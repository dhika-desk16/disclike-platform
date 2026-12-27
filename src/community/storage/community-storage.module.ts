
import { Module } from '@nestjs/common';
import { CommunityStorageService } from './community-storage.service.js';

@Module({
  providers: [CommunityStorageService],
  exports: [CommunityStorageService],
})
export class CommunityStorageModule {}
