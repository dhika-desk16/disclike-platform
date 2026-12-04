
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { DatabaseService } from '../../database/database.service.js';
import { TokenService } from '../services/token.service.js';
import type { AuthenticatedUser } from '../interfaces/authenticated-request.interface.js';

@Injectable()
export class JwtStrategy {
  constructor(
    private readonly tokenService: TokenService,
    private readonly database: DatabaseService,
  ) {}

  async validateAccessToken(token: string): Promise<AuthenticatedUser> {
    // Verify JWT signature, algorithm, and expiration.
    let payload;

    try {
      payload = await this.tokenService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    // Validate required JWT claims.
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string'
    ) {
      throw new UnauthorizedException('Invalid access token payload');
    }

    // Load user and refresh session concurrently.
    const [user, session] = await Promise.all([
      this.database.client.orm.public.User
        .where({ id: payload.sub })
        .first(),

      this.database.client.orm.public.RefreshSession
        .where({
          id: payload.sid,
          userId: payload.sub,
        })
        .first(),
    ]);

    // Reject deleted or unknown users.
    if (!user) {
      throw new UnauthorizedException('User is not available');
    }

    // Reject disabled accounts.
    if (user.disabledAt) {
      throw new UnauthorizedException('Account is disabled');
    }

    // Reject missing, revoked, or expired sessions.
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException('Session is no longer active');
    }

    // Return only safe user information.
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
    };
  }
}
