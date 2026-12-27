import { Module } from '@nestjs/common';
import { CommunityService } from './community.service.js';
import { CommunityController } from './community.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { ChannelService } from './channel.service.js';
import { CommunityStorageModule } from './storage/community-storage.module.js';

@Module({
  imports: [
    AuthModule,
    AuthorizationModule,
    CommunityStorageModule],
  controllers: [CommunityController],
  providers: [CommunityService, ChannelService, JwtAuthGuard],

})
export class CommunityModule { }
