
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
  ) { }

  async validateAccessToken(token: string): Promise<AuthenticatedUser> {

    let payload;

    try {
      payload = await this.tokenService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }


    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string'
    ) {
      throw new UnauthorizedException('Invalid access token payload');
    }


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


    if (!user) {
      throw new UnauthorizedException('User is not available');
    }


    if (user.disabledAt) {
      throw new UnauthorizedException('Account is disabled');
    }


    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException('Session is no longer active');
    }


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
