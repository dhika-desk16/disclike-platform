
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { EventsModule } from '../events/events.module.js';

import { NotificationController } from './notification.controller.js';
import { NotificationService } from './notification.service.js';

@Module({
  imports: [AuthModule, EventsModule],
  controllers: [NotificationController],
  providers: [NotificationService],
  exports: [NotificationService],
})
export class NotificationModule {}
