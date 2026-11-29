import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { DATABASE } from './database.constants.js';
import { db } from '../prisma/db.js';

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  constructor(
    @Inject(DATABASE)
    public readonly client: typeof db,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await this.client.close();
  }
}