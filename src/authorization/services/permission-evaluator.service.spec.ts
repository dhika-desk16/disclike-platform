
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  PermissionEvaluatorService,
  type EvaluatePermissionInput,
} from './permission-evaluator.service.js';

// Representasikan satu baris data database.
type Row = Record<string, unknown>;

// Definisikan data yang dapat digunakan oleh mock database.
interface TestData {
  members?: Row[];
  permissions?: Row[];
  assignments?: Row[];
  roles?: Row[];
  rolePermissions?: Row[];
  channels?: Row[];
  overrides?: Row[];
  overridePermissions?: Row[];
}

// Cocokkan data berdasarkan seluruh kondisi where.
function matches(row: Row, filter: Row): boolean {
  return Object.entries(filter).every(
    ([key, value]) => row[key] === value,
  );
}

// Buat mock tabel dengan operasi where, first, dan all.
function createTable(rows: Row[]) {
  return {
    where: vi.fn((filter: Row) => ({
      first: vi.fn(async () =>
        rows.find((row) => matches(row, filter)) ?? null,
      ),
      all: vi.fn(async () =>
        rows.filter((row) => matches(row, filter)),
      ),
    })),
  };
}

// Buat evaluator dengan database mock.
function createEvaluator(data: TestData = {}) {
  const publicDatabase = {
    CommunityMember: createTable(data.members ?? []),
    Permission: createTable(data.permissions ?? []),
    MemberRole: createTable(data.assignments ?? []),
    Role: createTable(data.roles ?? []),
    RolePermission: createTable(data.rolePermissions ?? []),
    Channel: createTable(data.channels ?? []),
    ChannelRoleOverride: createTable(data.overrides ?? []),
    ChannelRoleOverridePermission: createTable(
      data.overridePermissions ?? [],
    ),
  };

  const prismaMock = {
    db: {
      orm: {
        public: publicDatabase,
      },
    },
  } as unknown as PrismaService;

  return new PermissionEvaluatorService(prismaMock);
}

// Data dasar untuk pengujian.
const baseData: TestData = {
  members: [
    {
      id: 'member-1',
      userId: 'user-1',
      communityId: 'community-1',
      status: 'active',
    },
  ],
  permissions: [
    {
      id: 'permission-1',
      code: 'channel.message.send',
    },
  ],
  assignments: [
    {
      memberId: 'member-1',
      roleId: 'role-1',
    },
  ],
  roles: [
    {
      id: 'role-1',
      communityId: 'community-1',
    },
  ],
  rolePermissions: [
    {
      roleId: 'role-1',
      permissionId: 'permission-1',
    },
  ],
  channels: [
    {
      id: 'channel-1',
      communityId: 'community-1',
    },
  ],
};

// Data input standar untuk evaluator.
const baseInput: EvaluatePermissionInput = {
  userId: 'user-1',
  communityId: 'community-1',
  permission: 'channel.message.send',
};

// Jalankan seluruh pengujian PermissionEvaluatorService.
describe('PermissionEvaluatorService', () => {
  it('should deny when membership does not exist', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      members: [],
    });

    await expect(
      evaluator.hasPermission(baseInput),
    ).resolves.toBe(false);
  });

  it('should deny when membership is not active', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      members: [
        {
          id: 'member-1',
          userId: 'user-1',
          communityId: 'community-1',
          status: 'left',
        },
      ],
    });

    await expect(
      evaluator.hasPermission(baseInput),
    ).resolves.toBe(false);
  });

  it('should deny when permission does not exist', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      permissions: [],
    });

    await expect(
      evaluator.hasPermission(baseInput),
    ).resolves.toBe(false);
  });

  it('should deny when member has no assigned roles', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      assignments: [],
    });

    await expect(
      evaluator.hasPermission(baseInput),
    ).resolves.toBe(false);
  });

  it('should allow when role has the requested permission', async () => {
    const evaluator = createEvaluator(baseData);

    await expect(
      evaluator.hasPermission(baseInput),
    ).resolves.toBe(true);
  });

  it('should deny when channel belongs to another community', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      channels: [
        {
          id: 'channel-1',
          communityId: 'community-2',
        },
      ],
    });

    await expect(
      evaluator.hasPermission({
        ...baseInput,
        channelId: 'channel-1',
      }),
    ).resolves.toBe(false);
  });

  it('should deny when channel override is deny', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      overrides: [
        {
          id: 'override-1',
          channelId: 'channel-1',
          roleId: 'role-1',
        },
      ],
      overridePermissions: [
        {
          overrideId: 'override-1',
          permissionId: 'permission-1',
          effect: 'deny',
        },
      ],
    });

    await expect(
      evaluator.hasPermission({
        ...baseInput,
        channelId: 'channel-1',
      }),
    ).resolves.toBe(false);
  });

  it('should allow when any role has allow override, even if another role denies', async () => {
    const evaluator = createEvaluator({
      ...baseData,
      assignments: [
        {
          memberId: 'member-1',
          roleId: 'role-1',
        },
        {
          memberId: 'member-1',
          roleId: 'role-2',
        },
      ],
      roles: [
        {
          id: 'role-1',
          communityId: 'community-1',
        },
        {
          id: 'role-2',
          communityId: 'community-1',
        },
      ],
      overrides: [
        {
          id: 'override-1',
          channelId: 'channel-1',
          roleId: 'role-1',
        },
        {
          id: 'override-2',
          channelId: 'channel-1',
          roleId: 'role-2',
        },
      ],
      overridePermissions: [
        {
          overrideId: 'override-1',
          permissionId: 'permission-1',
          effect: 'deny',
        },
        {
          overrideId: 'override-2',
          permissionId: 'permission-1',
          effect: 'allow',
        },
      ],
    });

    await expect(
      evaluator.hasPermission({
        ...baseInput,
        channelId: 'channel-1',
      }),
    ).resolves.toBe(true);
  });

  it('should use base permission when no channel override exists', async () => {
    const evaluator = createEvaluator(baseData);

    await expect(
      evaluator.hasPermission({
        ...baseInput,
        channelId: 'channel-1',
      }),
    ).resolves.toBe(true);
  });
});
