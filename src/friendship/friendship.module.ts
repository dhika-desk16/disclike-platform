
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { EventsModule } from '../events/events.module.js';
import { NotificationModule } from '../notification/notification.module.js';

import { FriendshipController } from './friendship.controller.js';
import { FriendshipService } from './friendship.service.js';

@Module({
  imports: [
    AuthModule,
    EventsModule,
    NotificationModule,
  ],
  controllers: [FriendshipController],
  providers: [FriendshipService],
  exports: [FriendshipService],
})
export class FriendshipModule {}
