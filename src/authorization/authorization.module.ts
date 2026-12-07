
import { Module } from '@nestjs/common';

import { AuthorizationService } from './authorization.service.js';
import { AuthorizationController } from './authorization.controller.js';
import { PermissionEvaluatorService } from './services/permission-evaluator.service.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { RolesController } from './roles/roles.controller.js';
import { RolesService } from './roles/roles.service.js';

@Module({
  controllers: [
    AuthorizationController,
    RolesController,
  ],
  providers: [
    AuthorizationService,
    PermissionEvaluatorService,
    PermissionsGuard,
    RolesService,
  ],
  exports: [
    PermissionEvaluatorService,
    PermissionsGuard,
    RolesService,
  ],
})
export class AuthorizationModule {}
