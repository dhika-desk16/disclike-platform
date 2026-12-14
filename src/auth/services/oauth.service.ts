import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import { PrismaService } from '../../prisma/prisma.service.js';
import { TokenService } from './token.service.js';

export type OAuthProvider = 'google' | 'github';

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  username?: string | null;
  avatarUrl?: string | null;
}

@Injectable()
export class OAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
  ) {}

  async authenticate(
    profile: OAuthProfile,
    metadata?: {
      userAgent?: string;
      ipAddress?: string;
    },
  ) {
    const email = profile.email.trim().toLowerCase();

    if (
      !profile.providerAccountId ||
      !email ||
      !profile.emailVerified
    ) {
      throw new UnauthorizedException(
        'OAuth provider identity or verified email is invalid',
      );
    }

    return this.prisma.db.transaction(async (tx) => {
      const identity = await tx.orm.public.AuthIdentity
        .where({
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
        })
        .first();

      let user;

      if (identity) {
        user = await tx.orm.public.User
          .where({ id: identity.userId })
          .first();

        if (!user || user.disabledAt) {
          throw new UnauthorizedException('Account is unavailable');
        }
      } else {
        const existingUser = await tx.orm.public.User
          .where({ email })
          .first();

        if (existingUser) {
          throw new ConflictException(
            'Email is already registered. Sign in and link this provider separately.',
          );
        }

        const source =
          profile.username?.trim() || email.split('@')[0];

        const base =
          source
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 20) || 'user';

        let username: string | null = null;

        for (let attempt = 0; attempt < 10; attempt++) {
          const candidate =
            `${base}_${randomBytes(4).toString('hex')}`;

          const existingUsername = await tx.orm.public.User
            .where({ username: candidate })
            .first();

          if (!existingUsername) {
            username = candidate;
            break;
          }
        }

        if (!username) {
          throw new ConflictException(
            'Unable to generate a unique username',
          );
        }

        const displayName =
          profile.displayName.trim().slice(0, 50) ||
          email.split('@')[0];

        user = await tx.orm.public.User.create({
          email,
          username,
          displayName,
          passwordHash: null,
          avatarUrl: profile.avatarUrl ?? null,
          emailVerifiedAt: new Date(),
        });

        await tx.orm.public.AuthIdentity.create({
          userId: user.id,
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
        });
      }

      const refreshToken = this.tokenService.generateRefreshToken();
      const familyId = this.tokenService.generateFamilyId();

      const session = await tx.orm.public.RefreshSession.create({
        familyId,
        userId: user.id,
        tokenHash: this.tokenService.hashRefreshToken(refreshToken),
        deviceId: null,
        userAgent: metadata?.userAgent ?? null,
        ipAddress: metadata?.ipAddress ?? null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      const accessToken = await this.tokenService.generateAccessToken({
        sub: user.id,
        sid: session.id,
      });

      return {
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          bio: user.bio,
          emailVerifiedAt: user.emailVerifiedAt,
          createdAt: user.createdAt,
        },
        accessToken,
        refreshToken,
      };
    });
  }
}
