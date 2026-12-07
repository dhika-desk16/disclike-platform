
import { Module } from '@nestjs/common';

import { AuthorizationService } from './authorization.service.js';
import { AuthorizationController } from './authorization.controller.js';
import { PermissionEvaluatorService } from './services/permission-evaluator.service.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { RolesController } from './roles/roles.controller.js';
import { RolesService } from './roles/roles.service.js';
import { ChannelOverridesController } from './channel-overrides/channel-overrides.controller.js';
import { ChannelOverridesService } from './channel-overrides/channel-overrides.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    AuthModule,
  ],
  controllers: [
    AuthorizationController,
    RolesController,
    ChannelOverridesController,
  ],
  providers: [
    AuthorizationService,
    PermissionEvaluatorService,
    PermissionsGuard,
    RolesService,
    ChannelOverridesService,
  ],
  exports: [
    PermissionEvaluatorService,
    PermissionsGuard,
    RolesService,
    ChannelOverridesService,
  ],
})
export class AuthorizationModule { }
