
import {
  Controller,
  Get,
  Patch,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.js';
import { EventsGateway } from '../events/events.gateway.js';

import { NotificationService } from './notification.service.js';
import { FindNotificationsDto } from './dto/find-notifications.dto.js';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly eventsGateway: EventsGateway,
  ) {}

  @Get()
  findAll(
    @Req() request: AuthenticatedRequest,
    @Query() dto: FindNotificationsDto,
  ) {
    return this.notificationService.findAll(
      request.user.id,
      dto,
    );
  }

  @Get('unread-count')
  getUnreadCount(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notificationService.getUnreadCount(
      request.user.id,
    );
  }

  @Patch('read-all')
  async markAllAsRead(
    @Req() request: AuthenticatedRequest,
  ) {
    const userId = request.user.id;

    const result = await this.notificationService.markAllAsRead(userId);

    if (result.data.updatedCount > 0) {
      this.eventsGateway.emitNotificationsReadAll(userId, {
        updatedCount: result.data.updatedCount,
        unreadCount: 0,
      });
    }

    return result;
  }

  @Patch(':notificationId/read')
  async markAsRead(
    @Req() request: AuthenticatedRequest,
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
  ) {
    const userId = request.user.id;

    const result = await this.notificationService.markAsRead(
      userId,
      notificationId,
    );

    // Emit only when the notification state actually changes.
    if (result.message === 'Notification marked as read') {
      const unreadCount =
        await this.notificationService.getUnreadCount(userId);

      this.eventsGateway.emitNotificationRead(userId, {
        notification: result.data,
        unreadCount,
      });
    }

    return result;
  }
}
