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

import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { CreateAuthDto } from './dto/create-auth.dto.js';
import { UpdateAuthDto } from './dto/update-auth.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from './interfaces/authenticated-request.interface.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly emailVerificationService: EmailVerificationService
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
      .then(() => ({
        accepted: true,
      }));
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


  private getClearRefreshCookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/api/v1/auth',
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() request: AuthenticatedRequest) {

    return request.user;
  }

}
