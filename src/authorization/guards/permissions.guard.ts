
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { AuthenticatedRequest } from '../../auth/interfaces/authenticated-request.interface.js';
import {
  PERMISSIONS_KEY,
} from '../decorators/permissions.decorator.js';
import { PermissionEvaluatorService } from '../services/permission-evaluator.service.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionEvaluator: PermissionEvaluatorService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {

    const permissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );


    if (!permissions?.length) {
      return true;
    }


    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();


    if (!request.user?.id) {
      throw new ForbiddenException('Authenticated user is required');
    }


    const communityId = request.params['communityId'];
    const channelId = request.params['channelId'];


    if (typeof communityId !== 'string' || !communityId) {
      throw new ForbiddenException('Community context is required');
    }


    for (const permission of permissions) {
      const allowed = await this.permissionEvaluator.hasPermission({
        userId: request.user.id,
        communityId,
        permission,
        ...(typeof channelId === 'string' && channelId
          ? { channelId }
          : {}),
      });


      if (!allowed) {
        throw new ForbiddenException(
          `Missing required permission: ${permission}`,
        );
      }
    }

    return true;
  }
}
