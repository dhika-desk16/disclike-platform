import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './services/password.service.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { TokenService } from './services/token.service.js';

type PostgresQueryError = Error & {
  sqlState?: string;
  constraint?: string;
  table?: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly passwordService: PasswordService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly tokenService: TokenService,
  ) { }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();
    const displayName = dto.displayName.trim();

    if (!displayName) {
      throw new ConflictException('Display name cannot be empty');
    }

    const existingEmail = await this.database.client.orm.public.User
      .where({ email })
      .first();

    if (existingEmail) {
      throw new ConflictException('Email is already registered');
    }


    const existingUsername = await this.database.client.orm.public.User
      .where({ username })
      .first();

    if (existingUsername) {
      throw new ConflictException('Username is already taken');
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    try {

      const user = await this.database.client.orm.public.User.create({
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

    const user = await this.database.client.orm.public.User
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


    const session = await this.database.client.orm.public.RefreshSession.create({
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

    const result = await this.database.client.transaction(async (tx) => {

      const session = await tx.orm.public.RefreshSession
        .where({ tokenHash })
        .forUpdate()
        .first();

      if (!session) {
        return { status: 'invalid' as const };
      }


      if (session.revokedAt) {
        await tx.orm.public.RefreshSession
          .where({
            familyId: session.familyId,
            revokedAt: null,
          })
          .updateAll({
            revokedAt: now,
          });

        return { status: 'reuse' as const };
      }


      if (session.expiresAt.getTime() <= now.getTime()) {
        await tx.orm.public.RefreshSession
          .where({ id: session.id })
          .updateAll({
            revokedAt: now,
          });

        return { status: 'expired' as const };
      }


      const user = await tx.orm.public.User
        .where({ id: session.userId })
        .first();

      if (!user || user.disabledAt || !user.emailVerifiedAt) {

        await tx.orm.public.RefreshSession
          .where({
            familyId: session.familyId,
            revokedAt: null,
          })
          .updateAll({
            revokedAt: now,
          });

        return { status: 'unavailable' as const };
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
          expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        });


      const accessToken = await this.tokenService.generateAccessToken({
        sub: user.id,
        sid: nextSession.id,
      });

      return {
        status: 'success' as const,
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


    if (result.status !== 'success') {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    return result;
  }



  async logout(rawToken?: string): Promise<{ loggedOut: true }> {
    if (rawToken) {
      const tokenHash = this.tokenService.hashRefreshToken(rawToken);

      const now = new Date();

      await this.database.client.orm.public.RefreshSession
        .where({
          tokenHash,
          revokedAt: null,
        })
        .updateAll({
          revokedAt: now,
        });
    }

    return { loggedOut: true };
  }


}
