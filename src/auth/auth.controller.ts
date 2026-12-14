import {
  Controller,
  Post,
  Body,
  Res,
  Req,
  UnauthorizedException,
  UseGuards,
  Get,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';

import { EmailVerificationService } from './services/email-verification.service.js';
import { OAuthService, type OAuthProvider } from './services/oauth.service.js';
import { GoogleStrategy } from './strategies/google.strategy.js';
import { GitHubStrategy } from './strategies/github.strategy.js';

import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from './interfaces/authenticated-request.interface.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly oauthService: OAuthService,
    private readonly googleStrategy: GoogleStrategy,
    private readonly githubStrategy: GitHubStrategy,
    private readonly config: ConfigService,
  ) { }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  private getRefreshCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  private getClearRefreshCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/api/v1/auth',
    };
  }

  private getOAuthStateCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/api/v1/auth',
      maxAge: 10 * 60 * 1000,
    };
  }

  private getClearOAuthStateCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/api/v1/auth',
    };
  }

  private getFrontendUrl(path: string): string {
    const baseUrl = this.config.getOrThrow<string>('APP_BASE_URL');
    return new URL(path, baseUrl).toString();
  }

  private startOAuth(
    provider: OAuthProvider,
    response: Response,
  ) {
    const state = randomBytes(32).toString('base64url');

    response.cookie(
      `oauth_state_${provider}`,
      state,
      this.getOAuthStateCookieOptions(),
    );

    const authorizationUrl =
      provider === 'google'
        ? this.googleStrategy.getAuthorizationUrl(state)
        : this.githubStrategy.getAuthorizationUrl(state);

    return response.redirect(302, authorizationUrl);
  }

  private async completeOAuth(
    provider: OAuthProvider,
    request: Request,
    response: Response,
  ) {
    const stateCookieName = `oauth_state_${provider}`;
    const storedState = request.cookies?.[stateCookieName];

    response.clearCookie(
      stateCookieName,
      this.getClearOAuthStateCookieOptions(),
    );

    const state = request.query.state;
    const code = request.query.code;
    const providerError = request.query.error;

    if (providerError) {
      return response.redirect(
        302,
        this.getFrontendUrl('/login?oauth=cancelled'),
      );
    }

    if (
      typeof storedState !== 'string' ||
      typeof state !== 'string' ||
      typeof code !== 'string' ||
      !storedState ||
      !state ||
      !code
    ) {
      throw new UnauthorizedException(
        'Invalid OAuth callback parameters',
      );
    }

    const expected = Buffer.from(storedState);
    const received = Buffer.from(state);

    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      throw new UnauthorizedException(
        'OAuth state validation failed',
      );
    }

    try {
      const profile =
        provider === 'google'
          ? await this.googleStrategy.authenticate(code)
          : await this.githubStrategy.authenticate(code);

      const result = await this.oauthService.authenticate(
        profile,
        {
          userAgent: request.headers['user-agent'],
          ipAddress: request.ip,
        },
      );

      response.cookie(
        'refresh_token',
        result.refreshToken,
        this.getRefreshCookieOptions(),
      );

      return response.redirect(
        302,
        this.getFrontendUrl(
          `/auth/oauth/callback?provider=${provider}`,
        ),
      );
    } catch {
      return response.redirect(
        302,
        this.getFrontendUrl('/login?oauth=failed'),
      );
    }
  }

  @Get('google')
  googleLogin(
    @Res() response: Response,
  ) {
    return this.startOAuth('google', response);
  }

  @Get('google/callback')
  googleCallback(
    @Req() request: Request,
    @Res() response: Response,
  ) {
    return this.completeOAuth('google', request, response);
  }

  @Get('github')
  githubLogin(
    @Res() response: Response,
  ) {
    return this.startOAuth('github', response);
  }

  @Get('github/callback')
  githubCallback(
    @Req() request: Request,
    @Res() response: Response,
  ) {
    return this.completeOAuth('github', request, response);
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(dto, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });

    response.cookie(
      'refresh_token',
      result.refreshToken,
      this.getRefreshCookieOptions(),
    );

    return {
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Post('verify-email')
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.emailVerificationService.verifyEmail(dto.token);
  }

  @Post('resend-verification')
  @ResponseMessage(
    'If the account is eligible, a verification email will be sent.',
  )
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.emailVerificationService
      .resendVerificationEmail(dto.email)
      .then(() => ({ accepted: true }));
  }

  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const rawToken = request.cookies?.refresh_token;

    if (typeof rawToken !== 'string' || !rawToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const result = await this.authService.refresh(rawToken, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });

    response.cookie(
      'refresh_token',
      result.refreshToken,
      this.getRefreshCookieOptions(),
    );

    return {
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const rawToken = request.cookies?.refresh_token;

    await this.authService.logout(
      typeof rawToken === 'string' ? rawToken : undefined,
    );

    response.clearCookie(
      'refresh_token',
      this.getClearRefreshCookieOptions(),
    );

    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
