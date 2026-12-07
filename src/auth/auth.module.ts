
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './services/password.service.js';
import { EmailVerificationService } from './services/email-verification.service.js';
import { TokenService } from './services/token.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [
    EmailModule,
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    EmailVerificationService,
    TokenService,
    JwtStrategy,
    JwtAuthGuard,
  ],
  exports: [
    TokenService,
    JwtAuthGuard,
    JwtStrategy,
  ],
})
export class AuthModule { }
