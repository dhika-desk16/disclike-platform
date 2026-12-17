#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/e6b8a6acacc62d391a1223f0eb513af01c9ffbe07eec6eaf17676f78cf0a9c2d/contract';
import endContract from '../../snapshots/e6b8a6acacc62d391a1223f0eb513af01c9ffbe07eec6eaf17676f78cf0a9c2d/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e737d487a550c0d1f5df0c3bc39dbd7675b0f6c0368cec5f3e476efb6b3cee28/contract';
import startContract from '../../snapshots/e737d487a550c0d1f5df0c3bc39dbd7675b0f6c0368cec5f3e476efb6b3cee28/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'refresh_sessions',
        column: 'familyId',
        type: 'uuid',
        temporaryDefault: sql`'00000000-0000-0000-0000-000000000000'`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'refresh_sessions',
        index: 'refresh_sessions_familyId_idx_3d03045e',
        columns: ['familyId'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
