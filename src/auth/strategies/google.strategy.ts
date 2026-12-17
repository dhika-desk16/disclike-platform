import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

import type { OAuthProfile } from '../services/oauth.service.js';

@Injectable()
export class GoogleStrategy {
  private readonly client: OAuth2Client;

  constructor(private readonly config: ConfigService) {
    this.client = new OAuth2Client(
      this.config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      this.config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      this.config.get<string>(
        'GOOGLE_CALLBACK_URL',
        'http://localhost:3000/api/v1/auth/google/callback',
      ),
    );
  }

  getAuthorizationUrl(state: string): string {
    return this.client.generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      state,
      prompt: 'select_account',
    });
  }

  async authenticate(code: string): Promise<OAuthProfile> {
    try {
      const { tokens } = await this.client.getToken(code);

      if (!tokens.id_token) {
        throw new UnauthorizedException(
          'Google ID token is missing',
        );
      }

      const ticket = await this.client.verifyIdToken({
        idToken: tokens.id_token,
        audience: this.config.getOrThrow<string>(
          'GOOGLE_CLIENT_ID',
        ),
      });

      const payload = ticket.getPayload();

      if (
        !payload?.sub ||
        !payload.email ||
        payload.email_verified !== true
      ) {
        throw new UnauthorizedException(
          'Google account does not provide a verified email',
        );
      }

      return {
        provider: 'google',
        providerAccountId: payload.sub,
        email: payload.email,
        emailVerified: true,
        displayName:
          payload.name?.trim() ||
          payload.email.split('@')[0],
        username: payload.email.split('@')[0],
        avatarUrl: payload.picture ?? null,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException(
        'Google authentication failed',
      );
    }
  }
}
