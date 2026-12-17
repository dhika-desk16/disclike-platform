import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { OAuthProfile } from '../services/oauth.service.js';

interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string | null;
}

interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
}

@Injectable()
export class GitHubStrategy {
  constructor(private readonly config: ConfigService) {}

  getAuthorizationUrl(state: string): string {
    const url = new URL(
      'https://github.com/login/oauth/authorize',
    );

    url.searchParams.set(
      'client_id',
      this.config.getOrThrow<string>('GITHUB_CLIENT_ID'),
    );
    url.searchParams.set(
      'redirect_uri',
      this.config.get<string>(
        'GITHUB_CALLBACK_URL',
        'http://localhost:3000/api/v1/auth/github/callback',
      ),
    );
    url.searchParams.set('scope', 'read:user user:email');
    url.searchParams.set('state', state);

    return url.toString();
  }

  async authenticate(code: string): Promise<OAuthProfile> {
    try {
      const tokenResponse = await fetch(
        'https://github.com/login/oauth/access_token',
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            client_id: this.config.getOrThrow<string>(
              'GITHUB_CLIENT_ID',
            ),
            client_secret: this.config.getOrThrow<string>(
              'GITHUB_CLIENT_SECRET',
            ),
            code,
            redirect_uri: this.config.get<string>(
              'GITHUB_CALLBACK_URL',
              'http://localhost:3000/api/v1/auth/github/callback',
            ),
          }),
        },
      );

      if (!tokenResponse.ok) {
        throw new UnauthorizedException(
          'GitHub token exchange failed',
        );
      }

      const token =
        (await tokenResponse.json()) as GitHubTokenResponse;

      if (!token.access_token || token.error) {
        throw new UnauthorizedException(
          'GitHub access token is invalid',
        );
      }

      const headers = {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.access_token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Disclike',
      };

      const [userResponse, emailResponse] = await Promise.all([
        fetch('https://api.github.com/user', { headers }),
        fetch('https://api.github.com/user/emails', { headers }),
      ]);

      if (!userResponse.ok || !emailResponse.ok) {
        throw new UnauthorizedException(
          'Unable to retrieve GitHub account information',
        );
      }

      const user = (await userResponse.json()) as GitHubUser;
      const emails =
        (await emailResponse.json()) as GitHubEmail[];

      const verifiedEmail = emails.find(
        (item) => item.primary && item.verified,
      );

      if (
        !user.id ||
        !user.login ||
        !verifiedEmail?.email
      ) {
        throw new UnauthorizedException(
          'GitHub account does not provide a verified primary email',
        );
      }

      return {
        provider: 'github',
        providerAccountId: String(user.id),
        email: verifiedEmail.email,
        emailVerified: true,
        displayName:
          user.name?.trim() || user.login,
        username: user.login,
        avatarUrl: user.avatar_url ?? null,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException(
        'GitHub authentication failed',
      );
    }
  }
}
