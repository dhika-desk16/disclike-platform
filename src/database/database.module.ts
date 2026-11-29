import { Global, Module } from '@nestjs/common';
import { DATABASE } from './database.constants.js';
import { DatabaseService } from './database.service.js';
import { db } from '../prisma/db.js';

@Global()
@Module({
  providers: [
    {
      provide: DATABASE,
      useValue: db,
    },
    DatabaseService,
  ],
  exports: [DATABASE, DatabaseService],
})
export class DatabaseModule {}