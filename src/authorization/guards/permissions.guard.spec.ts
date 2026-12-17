
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { PermissionsGuard } from './permissions.guard.js';
import { PermissionEvaluatorService } from '../services/permission-evaluator.service.js';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;

  const reflector = {
    getAllAndOverride: vi.fn(),
  };

  const permissionEvaluator = {
    hasPermission: vi.fn(),
  };

  const request = {
    user: {
      id: 'user-1',
    },
    params: {
      communityId: 'community-1',
    },
  };

  const context = {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: vi.fn().mockReturnValue({
      getRequest: vi.fn().mockReturnValue(request),
    }),
  } as unknown as ExecutionContext;

  beforeEach(() => {
    vi.clearAllMocks();

    guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      permissionEvaluator as unknown as PermissionEvaluatorService,
    );

    request.user = {
      id: 'user-1',
    };

    request.params = {
      communityId: 'community-1',
    };
  });

  it('should allow endpoint without permission metadata', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(permissionEvaluator.hasPermission).not.toHaveBeenCalled();
  });

  it('should allow user with required permission', async () => {
    reflector.getAllAndOverride.mockReturnValue(['community.manage']);
    permissionEvaluator.hasPermission.mockResolvedValue(true);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(permissionEvaluator.hasPermission).toHaveBeenCalledWith({
      userId: 'user-1',
      communityId: 'community-1',
      permission: 'community.manage',
    });
  });

  it('should reject user without required permission', async () => {
    reflector.getAllAndOverride.mockReturnValue(['community.manage']);
    permissionEvaluator.hasPermission.mockResolvedValue(false);

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('should reject request without communityId', async () => {
    reflector.getAllAndOverride.mockReturnValue(['community.manage']);
    request.params = {};

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );

    expect(permissionEvaluator.hasPermission).not.toHaveBeenCalled();
  });

  it('should reject request without authenticated user', async () => {
    reflector.getAllAndOverride.mockReturnValue(['community.manage']);
    request.user = undefined as never;

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );

    expect(permissionEvaluator.hasPermission).not.toHaveBeenCalled();
  });
});
