#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/956398a967c1de0fcbf4171a7f58411c0cb4c23e438657ce19e166fe4638200c/contract';
import startContract from '../../snapshots/956398a967c1de0fcbf4171a7f58411c0cb4c23e438657ce19e166fe4638200c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e737d487a550c0d1f5df0c3bc39dbd7675b0f6c0368cec5f3e476efb6b3cee28/contract';
import endContract from '../../snapshots/e737d487a550c0d1f5df0c3bc39dbd7675b0f6c0368cec5f3e476efb6b3cee28/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  sql,
  rawSql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('passwordHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'invitations',
        column: 'updatedAt',
        type: 'timestamptz(3)',
        temporaryDefault: sql`'epoch'`,
      }),
      rawSql({
        id: 'data.backfill-invitations-updatedAt',
        label: 'Backfill invitations.updatedAt from createdAt',
        operationClass: 'data',
        target: {
          id: 'postgres',
          details: {
            schema: 'public',
            objectType: 'column',
            name: 'updatedAt',
            table: 'invitations',
          },
        },
        precheck: [
          {
            description: 'Check invitations with temporary epoch timestamp',
            sql: `SELECT EXISTS (
        SELECT 1
        FROM "public"."invitations"
        WHERE "updatedAt" = TIMESTAMPTZ 'epoch'
      ) AS "result"`,
          },
        ],
        execute: [
          {
            description: 'Backfill updatedAt from createdAt',
            sql: `UPDATE "public"."invitations"
        SET "updatedAt" = "createdAt"
        WHERE "updatedAt" = TIMESTAMPTZ 'epoch'`,
          },
        ],
        postcheck: [
          {
            description: 'Verify no temporary epoch timestamps remain',
            sql: `SELECT NOT EXISTS (
        SELECT 1
        FROM "public"."invitations"
        WHERE "updatedAt" = TIMESTAMPTZ 'epoch'
      ) AS "result"`,
          },
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'invitations',
        index: 'invitations_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'join_requests',
        index: 'join_requests_invitationId_idx_1b0e1acd',
        columns: ['invitationId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'invitations',
        foreignKey: {
          name: 'invitations_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'join_requests',
        foreignKey: {
          name: 'join_requests_invitationId_fkey',
          columns: ['invitationId'],
          references: { schema: 'public', table: 'invitations', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
