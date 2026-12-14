import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './services/password.service.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { TokenService } from './services/token.service.js';
import { SessionSocketRegistry } from './services/session-socket-registry.service.js';

type PostgresQueryError = Error & {
  sqlState?: string;
  constraint?: string;
  table?: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly tokenService: TokenService,
    private readonly sessionSocketRegistry: SessionSocketRegistry,
  ) { }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();
    const displayName = dto.displayName.trim();

    if (!displayName) {
      throw new ConflictException('Display name cannot be empty');
    }

    const existingEmail = await this.prisma.db.orm.public.User
      .where({ email })
      .first();

    if (existingEmail) {
      throw new ConflictException('Email is already registered');
    }


    const existingUsername = await this.prisma.db.orm.public.User
      .where({ username })
      .first();

    if (existingUsername) {
      throw new ConflictException('Username is already taken');
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    try {

      const user = await this.prisma.db.orm.public.User.create({
        email,
        username,
        displayName,
        passwordHash,
      });

      await this.emailVerificationService.sendVerificationEmail({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
      });

      return {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        emailVerifiedAt: user.emailVerifiedAt,
        createdAt: user.createdAt,
      };


    } catch (error: unknown) {

      if (error instanceof Error) {
        const databaseError = error as PostgresQueryError;

        if (databaseError.sqlState === '23505') {
          if (databaseError.constraint?.includes('email')) {
            throw new ConflictException('Email is already registered');
          }

          if (databaseError.constraint?.includes('username')) {
            throw new ConflictException('Username is already taken');
          }
        }
      }

      throw error;
    }
  }


  async login(
    dto: { email: string; password: string },
    metadata?: {
      userAgent?: string;
      ipAddress?: string;
    },
  ) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.db.orm.public.User
      .where({ email })
      .first();


    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await this.passwordService.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }


    if (user.disabledAt) {
      throw new UnauthorizedException('Account is unavailable');
    }


    if (!user.emailVerifiedAt) {
      throw new ForbiddenException('Email address is not verified');
    }


    const familyId = this.tokenService.generateFamilyId();


    const refreshToken = this.tokenService.generateRefreshToken();


    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);


    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);


    const session = await this.prisma.db.orm.public.RefreshSession.create({
      familyId,
      userId: user.id,
      tokenHash,
      deviceId: null,
      userAgent: metadata?.userAgent ?? null,
      ipAddress: metadata?.ipAddress ?? null,
      expiresAt,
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
  }

  async refresh(
    rawToken: string,
    metadata?: {
      userAgent?: string;
      ipAddress?: string;
    },
  ) {
    const tokenHash = this.tokenService.hashRefreshToken(rawToken);
    const now = new Date();

    const nextRefreshToken = this.tokenService.generateRefreshToken();
    const nextTokenHash =
      this.tokenService.hashRefreshToken(nextRefreshToken);

    const result = await this.prisma.db.transaction(async (tx) => {
      const session = await tx.orm.public.RefreshSession
        .where({ tokenHash })
        .forUpdate()
        .first();

      if (!session) {
        return { status: 'invalid' as const };
      }


      if (session.revokedAt) {
        const familySessions =
          await tx.orm.public.RefreshSession
            .where({ familyId: session.familyId })
            .all();

        await tx.orm.public.RefreshSession
          .where({
            familyId: session.familyId,
            revokedAt: null,
          })
          .updateAll({
            revokedAt: now,
          });

        return {
          status: 'reuse' as const,
          sessionIds: familySessions.map(
            (item) => item.id,
          ),
        };
      }


      if (session.expiresAt.getTime() <= now.getTime()) {
        await tx.orm.public.RefreshSession
          .where({ id: session.id })
          .updateAll({
            revokedAt: now,
          });

        return {
          status: 'expired' as const,
          sessionIds: [session.id],
        };
      }

      const user = await tx.orm.public.User
        .where({ id: session.userId })
        .first();


      if (!user || user.disabledAt || !user.emailVerifiedAt) {
        const familySessions =
          await tx.orm.public.RefreshSession
            .where({ familyId: session.familyId })
            .all();

        await tx.orm.public.RefreshSession
          .where({
            familyId: session.familyId,
            revokedAt: null,
          })
          .updateAll({
            revokedAt: now,
          });

        return {
          status: 'unavailable' as const,
          sessionIds: familySessions.map(
            (item) => item.id,
          ),
        };
      }


      await tx.orm.public.RefreshSession
        .where({
          id: session.id,
          revokedAt: null,
        })
        .updateAll({
          revokedAt: now,
          lastUsedAt: now,
        });

      const nextSession =
        await tx.orm.public.RefreshSession.create({
          familyId: session.familyId,
          userId: session.userId,
          tokenHash: nextTokenHash,
          deviceId: session.deviceId,
          userAgent: metadata?.userAgent ?? session.userAgent,
          ipAddress: metadata?.ipAddress ?? session.ipAddress,
          expiresAt: new Date(
            now.getTime() + 7 * 24 * 60 * 60 * 1000,
          ),
        });

      const accessToken =
        await this.tokenService.generateAccessToken({
          sub: user.id,
          sid: nextSession.id,
        });

      return {
        status: 'success' as const,
        previousSessionId: session.id,
        accessToken,
        refreshToken: nextRefreshToken,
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
      };
    });

    if (result.status === 'success') {
      this.sessionSocketRegistry.disconnectSession(
        result.previousSessionId,
      );

      return {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      };
    }

    if (
      'sessionIds' in result &&
      Array.isArray(result.sessionIds)
    ) {
      this.sessionSocketRegistry.disconnectSessions(
        result.sessionIds,
      );
    }

    throw new UnauthorizedException(
      'Refresh token is invalid or expired',
    );
  }



  async logout(rawToken?: string): Promise<{ loggedOut: true }> {
    if (rawToken) {
      const tokenHash =
        this.tokenService.hashRefreshToken(rawToken);

      const now = new Date();


      const result = await this.prisma.db.transaction(async (tx) => {
        const session = await tx.orm.public.RefreshSession
          .where({
            tokenHash,
            revokedAt: null,
          })
          .forUpdate()
          .first();

        if (!session) {
          return { sessionId: null };
        }

        await tx.orm.public.RefreshSession
          .where({
            id: session.id,
            revokedAt: null,
          })
          .updateAll({
            revokedAt: now,
          });

        return {
          sessionId: session.id,
        };
      });


      if (result.sessionId) {
        this.sessionSocketRegistry.disconnectSession(
          result.sessionId,
        );
      }
    }

    return { loggedOut: true };
  }


}
