import { Module } from '@nestjs/common';
import { CommunityService } from './community.service.js';
import { CommunityController } from './community.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';

@Module({
  imports: [AuthModule,
    AuthorizationModule],
  controllers: [CommunityController],
  providers: [CommunityService, JwtAuthGuard],

})
export class CommunityModule { }
