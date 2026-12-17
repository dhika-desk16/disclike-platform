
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
import { SessionSocketRegistry } from './services/session-socket-registry.service.js';
import { OAuthService } from './services/oauth.service.js';
import { GoogleStrategy } from './strategies/google.strategy.js';
import { GitHubStrategy } from './strategies/github.strategy.js';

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
    OAuthService,
    GoogleStrategy,
    GitHubStrategy,
    JwtStrategy,
    JwtAuthGuard,
    SessionSocketRegistry,
  ],
  exports: [
    TokenService,
    JwtAuthGuard,
    JwtStrategy,
    SessionSocketRegistry,
  ],
})
export class AuthModule { }
