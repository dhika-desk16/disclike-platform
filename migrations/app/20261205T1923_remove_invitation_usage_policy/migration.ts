#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/00642cbd6081e22475910ff8ef4b17c2e4a3094b584e8ca21385f76b733fbca7/contract';
import startContract from '../../snapshots/00642cbd6081e22475910ff8ef4b17c2e4a3094b584e8ca21385f76b733fbca7/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e34a278719487b156be26a7c60e1b8fd6052d4eaf95ef055f68398b501b7e06d/contract';
import endContract from '../../snapshots/e34a278719487b156be26a7c60e1b8fd6052d4eaf95ef055f68398b501b7e06d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'invitations',
        constraint: 'invitations_usagePolicy_check_dbf883ee',
      }),
      this.dropColumn({ schema: 'public', table: 'invitations', column: 'usagePolicy' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
