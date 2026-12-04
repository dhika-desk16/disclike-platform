
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtStrategy } from '../strategies/jwt.strategy.js';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtStrategy: JwtStrategy,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    // Require a Bearer access token.
    if (!authorization) {
      throw new UnauthorizedException('Access token is required');
    }

    const match = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
      throw new UnauthorizedException('Invalid authorization header');
    }

    // Validate the token and attach authenticated user to request.
    request.user = await this.jwtStrategy.validateAccessToken(match[1]);

    return true;
  }
}
