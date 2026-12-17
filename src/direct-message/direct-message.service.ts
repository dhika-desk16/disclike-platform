
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import type { FindDirectMessagesDto } from './dto/find-direct-messages.dto.js';
import type { CreateDirectMessageDto } from './dto/create-direct-message.dto.js';
import type { UpdateDirectMessageDto } from './dto/update-direct-message.dto.js';
import { NotificationService } from '../notification/notification.service.js';
import { EventsGateway } from '../events/events.gateway.js';

@Injectable()
export class DirectMessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly eventsGateway: EventsGateway,
  ) { }
  // Lock users in a deterministic order to coordinate with block operations.
  private async lockUsers(tx: any, userIds: string[]) {
    const sortedIds = [...new Set(userIds)].sort();
    const users = new Map<string, any>();

    for (const id of sortedIds) {
      const user = await tx.orm.public.User
        .where({ id })
        .forUpdate()
        .first();

      if (!user) {
        throw new NotFoundException('User not found');
      }

      if (user.disabledAt !== null) {
        throw new ForbiddenException('This account is disabled');
      }

      users.set(id, user);
    }

    return users;
  }

  private async assertNotBlocked(
    tx: any,
    firstUserId: string,
    secondUserId: string,
  ) {
    const [firstBlocksSecond, secondBlocksFirst] = await Promise.all([
      tx.orm.public.UserBlock
        .where({
          blockerId: firstUserId,
          blockedId: secondUserId,
        })
        .first(),
      tx.orm.public.UserBlock
        .where({
          blockerId: secondUserId,
          blockedId: firstUserId,
        })
        .first(),
    ]);

    if (firstBlocksSecond || secondBlocksFirst) {
      throw new ForbiddenException(
        'Direct messaging is unavailable because one user has blocked the other',
      );
    }
  }

  private async findConversation(
    conversationId: string,
    userId: string,
  ) {
    const conversation = await this.prisma.db.orm.public.DirectConversation
      .where({ id: conversationId })
      .first();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (
      conversation.userOneId !== userId &&
      conversation.userTwoId !== userId
    ) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }

    return conversation;
  }

  private async getPublicUser(userId: string) {
    const user = await this.prisma.db.orm.public.User
      .where({ id: userId })
      .first();

    if (!user) {
      throw new NotFoundException('Conversation participant not found');
    }

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    };
  }

  async createConversation(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw new BadRequestException(
        'You cannot create a conversation with yourself',
      );
    }

    return this.prisma.db.transaction(async (tx) => {
      await this.lockUsers(tx, [currentUserId, targetUserId]);
      await this.assertNotBlocked(tx, currentUserId, targetUserId);

      // Canonical ordering prevents reversed duplicate conversations.
      const [userOneId, userTwoId] = [
        currentUserId,
        targetUserId,
      ].sort();

      let conversation = await tx.orm.public.DirectConversation
        .where({ userOneId, userTwoId })
        .first();

      let created = false;

      if (!conversation) {
        conversation = await tx.orm.public.DirectConversation.create({
          userOneId,
          userTwoId,
        });
        created = true;
      }

      return {
        message: created
          ? 'Conversation created successfully'
          : 'Conversation retrieved successfully',
        data: {
          ...conversation,
          participant: await this.getPublicUser(targetUserId),
        },
      };
    });
  }

  async findConversations(userId: string) {
    const [asUserOne, asUserTwo] = await Promise.all([
      this.prisma.db.orm.public.DirectConversation
        .where({ userOneId: userId })
        .all(),
      this.prisma.db.orm.public.DirectConversation
        .where({ userTwoId: userId })
        .all(),
    ]);

    const conversations = [...asUserOne, ...asUserTwo].sort(
      (a: any, b: any) =>
        new Date(b.updatedAt).getTime() -
        new Date(a.updatedAt).getTime(),
    );

    const data = await Promise.all(
      conversations.map(async (conversation: any) => {
        const participantId =
          conversation.userOneId === userId
            ? conversation.userTwoId
            : conversation.userOneId;

        const [participant, latestMessage] = await Promise.all([
          this.getPublicUser(participantId),
          this.prisma.db.orm.public.DirectMessage
            .where({
              conversationId: conversation.id,
              deletedAt: null,
            })
            .orderBy([
              (message) => message.createdAt.desc(),
              (message) => message.id.desc(),
            ])
            .first(),
        ]);

        return {
          ...conversation,
          participant,
          latestMessage: latestMessage
            ? {
              id: latestMessage.id,
              authorId: latestMessage.authorId,
              content: latestMessage.content,
              createdAt: latestMessage.createdAt,
              editedAt: latestMessage.editedAt,
            }
            : null,
        };
      }),
    );

    return {
      message: 'Conversations retrieved successfully',
      data,
    };
  }

  async findMessages(
    userId: string,
    conversationId: string,
    dto: FindDirectMessagesDto,
  ) {
    await this.findConversation(conversationId, userId);

    const [messages, aggregate] = await Promise.all([
      this.prisma.db.orm.public.DirectMessage
        .where({
          conversationId,
          deletedAt: null,
        })
        .orderBy([
          (message) => message.createdAt.desc(),
          (message) => message.id.desc(),
        ])
        .limit(dto.limit)
        .offset(dto.offset)
        .all(),

      this.prisma.db.orm.public.DirectMessage
        .where({
          conversationId,
          deletedAt: null,
        })
        .aggregate((a) => ({
          total: a.count(),
        })),
    ]);

    const total = Number(aggregate.total);

    return {
      message: 'Messages retrieved successfully',
      data: messages.reverse(),
      pagination: {
        limit: dto.limit,
        offset: dto.offset,
        total,
        hasMore: dto.offset + messages.length < total,
      },
    };
  }



  async createMessage(
    userId: string,
    conversationId: string,
    dto: CreateDirectMessageDto,
  ) {
    const result = await this.prisma.db.transaction(async (tx) => {
      const conversation = await tx.orm.public.DirectConversation
        .where({ id: conversationId })
        .first();

      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }

      if (
        conversation.userOneId !== userId &&
        conversation.userTwoId !== userId
      ) {
        throw new ForbiddenException(
          'You are not a participant in this conversation',
        );
      }

      const participantId =
        conversation.userOneId === userId
          ? conversation.userTwoId
          : conversation.userOneId;

      await this.lockUsers(tx, [userId, participantId]);
      await this.assertNotBlocked(tx, userId, participantId);

      // Create the direct message.
      const message = await tx.orm.public.DirectMessage.create({
        conversationId,
        authorId: userId,
        content: dto.content.trim(),
      });

      // Update conversation activity timestamp.
      await tx.orm.public.DirectConversation
        .where({ id: conversationId })
        .update({
          updatedAt: new Date(),
        });

      // Persist notification in the same database transaction.
      const notification =
        await this.notificationService.createInTransaction(tx, {
          recipientId: participantId,
          actorId: userId,
          type: 'message',
          title: 'New Message',
          body: 'You received a new direct message.',
          data: {
            conversationId,
            directMessageId: message.id,
          },
        });

      return {
        response: {
          message: 'Message created successfully',
          data: message,
        },
        notification,
      };
    });

    if (result.notification) {
      this.eventsGateway.emitNotificationCreated(
        result.notification.recipientId,
        result.notification,
      );
    }

    return result.response;
  }



  async updateMessage(
    userId: string,
    conversationId: string,
    messageId: string,
    dto: UpdateDirectMessageDto,
  ) {
    return this.prisma.db.transaction(async (tx) => {
      const conversation = await tx.orm.public.DirectConversation
        .where({ id: conversationId })
        .first();

      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }

      if (
        conversation.userOneId !== userId &&
        conversation.userTwoId !== userId
      ) {
        throw new ForbiddenException(
          'You are not a participant in this conversation',
        );
      }

      const message = await tx.orm.public.DirectMessage
        .where({ id: messageId, conversationId })
        .forUpdate()
        .first();

      if (!message || message.deletedAt !== null) {
        throw new NotFoundException('Message not found');
      }

      if (message.authorId !== userId) {
        throw new ForbiddenException(
          'You can only edit your own messages',
        );
      }

      const updatedMessage = await tx.orm.public.DirectMessage
        .where({ id: messageId, conversationId })
        .update({
          content: dto.content.trim(),
          editedAt: new Date(),
        });

      return {
        message: 'Message updated successfully',
        data: updatedMessage,
      };
    });
  }

  async removeMessage(
    userId: string,
    conversationId: string,
    messageId: string,
  ) {
    return this.prisma.db.transaction(async (tx) => {
      const conversation = await tx.orm.public.DirectConversation
        .where({ id: conversationId })
        .first();

      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }

      if (
        conversation.userOneId !== userId &&
        conversation.userTwoId !== userId
      ) {
        throw new ForbiddenException(
          'You are not a participant in this conversation',
        );
      }

      const message = await tx.orm.public.DirectMessage
        .where({ id: messageId, conversationId })
        .forUpdate()
        .first();

      if (!message || message.deletedAt !== null) {
        throw new NotFoundException('Message not found');
      }

      if (message.authorId !== userId) {
        throw new ForbiddenException(
          'You can only delete your own messages',
        );
      }

      await tx.orm.public.DirectMessage
        .where({ id: messageId, conversationId })
        .update({
          deletedAt: new Date(),
          content: null,
        });

      return {
        message: 'Message deleted successfully',
      };
    });
  }
}
