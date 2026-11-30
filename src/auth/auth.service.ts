
import {
  ConflictException,
  Injectable,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './services/password.service.js';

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
  ) {}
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
}
