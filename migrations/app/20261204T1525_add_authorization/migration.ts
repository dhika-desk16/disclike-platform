#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/00642cbd6081e22475910ff8ef4b17c2e4a3094b584e8ca21385f76b733fbca7/contract';
import endContract from '../../snapshots/00642cbd6081e22475910ff8ef4b17c2e4a3094b584e8ca21385f76b733fbca7/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e6b8a6acacc62d391a1223f0eb513af01c9ffbe07eec6eaf17676f78cf0a9c2d/contract';
import startContract from '../../snapshots/e6b8a6acacc62d391a1223f0eb513af01c9ffbe07eec6eaf17676f78cf0a9c2d/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'channel_role_overrides',
        constraint: 'channel_role_overrides_allowPermissions_elem_not_null_95ce3a0e',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'channel_role_overrides',
        constraint: 'channel_role_overrides_denyPermissions_elem_not_null_f21856ef',
      }),
      this.dropColumn({
        schema: 'public',
        table: 'channel_role_overrides',
        column: 'allowPermissions',
      }),
      this.dropColumn({
        schema: 'public',
        table: 'channel_role_overrides',
        column: 'denyPermissions',
      }),
      this.createTable({
        schema: 'public',
        table: 'channel_role_override_permissions',
        columns: [
          col('effect', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('overrideId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('permissionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'channel_role_override_permissions_effect_check_42ce71e5',
            sql`"effect" IN ('allow', 'deny')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'channel_role_override_permissions',
        constraint: 'channel_role_override_permissions_overrideId_permissionId_key',
        columns: ['overrideId', 'permissionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'channel_role_override_permissions',
        index: 'channel_role_override_permissions_overrideId_idx_72cf4063',
        columns: ['overrideId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'channel_role_override_permissions',
        index: 'channel_role_override_permissions_permissionId_idx_f46fcdf5',
        columns: ['permissionId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'channel_role_override_permissions',
        foreignKey: {
          name: 'channel_role_override_permissions_overrideId_fkey',
          columns: ['overrideId'],
          references: { schema: 'public', table: 'channel_role_overrides', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'channel_role_override_permissions',
        foreignKey: {
          name: 'channel_role_override_permissions_permissionId_fkey',
          columns: ['permissionId'],
          references: { schema: 'public', table: 'permissions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
