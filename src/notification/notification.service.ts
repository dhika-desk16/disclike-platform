
import {
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import type { FindNotificationsDto } from './dto/find-notifications.dto.js';

@Injectable()
export class NotificationService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }


    async findAll(userId: string, dto: FindNotificationsDto) {
        const [notifications, unreadCount] = await Promise.all([
            this.prisma.db.orm.public.Notification
                .where({ recipientId: userId })
                .orderBy((item) => item.createdAt.desc())
                .offset(dto.offset)
                .limit(dto.limit)
                .all(),

            this.getUnreadCount(userId),
        ]);

        return {
            message: 'Notifications retrieved successfully',
            data: notifications,
            meta: {
                limit: dto.limit,
                offset: dto.offset,
                unreadCount,
            },
        };
    }


    async getUnreadCount(userId: string): Promise<number> {
        const result = await this.prisma.db.orm.public.Notification
            .where({
                recipientId: userId,
                readAt: null,
            })
            .aggregate((a) => ({
                total: a.count(),
            }));

        return Number(result.total);
    }


    async markAsRead(userId: string, notificationId: string) {
        const notification = await this.prisma.db.orm.public.Notification
            .where({
                id: notificationId,
                recipientId: userId,
            })
            .first();

        if (!notification) {
            throw new NotFoundException('Notification not found');
        }

        if (notification.readAt !== null) {
            return {
                message: 'Notification already read',
                data: notification,
            };
        }

        const updated = await this.prisma.db.orm.public.Notification
            .where({
                id: notificationId,
                recipientId: userId,
            })
            .update({
                readAt: new Date(),
            });

        return {
            message: 'Notification marked as read',
            data: updated,
        };
    }


    async markAllAsRead(userId: string) {
        const unreadNotifications = await this.prisma.db.orm.public.Notification
            .where({
                recipientId: userId,
                readAt: null,
            })
            .all();

        const readAt = new Date();

        await Promise.all(
            unreadNotifications.map((notification) =>
                this.prisma.db.orm.public.Notification
                    .where({
                        id: notification.id,
                        recipientId: userId,
                        readAt: null,
                    })
                    .update({ readAt }),
            ),
        );

        return {
            message: 'All notifications marked as read',
            data: {
                updatedCount: unreadNotifications.length,
            },
        };
    }



    async createInTransaction(
        tx: any,
        payload: {
            recipientId: string;
            actorId: string;
            type: 'friend_request' | 'friend_accepted' | 'message';
            title: string;
            body: string;
            data?: Record<string, unknown>;
        },
    ) {
        if (payload.recipientId === payload.actorId) {
            return null;
        }

        return tx.orm.public.Notification.create({
            recipientId: payload.recipientId,
            actorId: payload.actorId,
            type: payload.type,
            title: payload.title,
            body: payload.body,
            data: payload.data ?? null,
        });
    }

}
