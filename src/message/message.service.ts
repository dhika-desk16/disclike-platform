
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { PermissionEvaluatorService } from '../authorization/services/permission-evaluator.service.js';
import { CreateMessageDto } from './dto/create-message.dto.js';
import { UpdateMessageDto } from './dto/update-message.dto.js';
import { CreateMessageReactionDto } from './dto/create-message-reaction.dto.js';

@Injectable()
export class MessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
  ) { }

  async assertChannelAccess(
    communityId: string,
    channelId: string,
    userId: string,
  ): Promise<void> {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }
  }


  async create(
    communityId: string,
    channelId: string,
    userId: string,
    dto: CreateMessageDto,
  ) {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }


    const canCreate = await this.permissionEvaluator.hasPermission({
      userId,
      communityId,
      permission: 'message.create',
      channelId,
    });

    if (!canCreate) {
      throw new ForbiddenException(
        'You do not have permission to create messages',
      );
    }


    if (dto.replyToId) {
      const replyMessage = await this.prisma.db.orm.public.Message
        .where({
          id: dto.replyToId,
          channelId,
        })
        .first();

      if (!replyMessage) {
        throw new BadRequestException(
          'Reply message does not exist in this channel',
        );
      }

      if (replyMessage.deletedAt !== null) {
        throw new BadRequestException(
          'Cannot reply to a deleted message',
        );
      }
    }


    const message = await this.prisma.db.orm.public.Message.create({
      channelId,
      authorId: userId,
      replyToId: dto.replyToId ?? null,
      content: dto.content,
      type: 'default',
    });

    return {
      message: 'Message created successfully',
      data: message,
    };
  }




  async findAll(
    communityId: string,
    channelId: string,
    userId: string,
    limit = 50,
  ) {

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException(
        'Limit must be between 1 and 100',
      );
    }


    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }

    const messages = await this.prisma.db.orm.public.Message
      .where({
        channelId,
        deletedAt: null,
      })
      .include('attachments', (attachment) =>
        attachment.orderBy((item) => item.createdAt.asc()),
      )
      .orderBy((message) => message.createdAt.desc())
      .limit(limit + 1)
      .all();


    const hasMore = messages.length > limit;

    const items = messages.slice(0, limit);

    const data = items.map(({ attachments, ...message }) => ({
      ...message,
      attachments: attachments.map((attachment) => ({
        id: attachment.id,
        messageId: attachment.messageId,
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
        fileSize: attachment.fileSize?.toString() ?? null,
        createdAt: attachment.createdAt,
        downloadUrl:
          `/api/v1/community/${communityId}/channels/${channelId}/messages/${message.id}/attachments/${attachment.id}`,
      })),
    }));

    return {
      message: 'Messages retrieved successfully',
      data,
      pagination: {
        limit,
        hasMore,
      },
    };

  }




  async update(
    communityId: string,
    channelId: string,
    messageId: string,
    userId: string,
    dto: UpdateMessageDto,
  ) {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }


    return this.prisma.db.transaction(async (tx) => {
      const message = await tx.orm.public.Message
        .where({
          id: messageId,
          channelId,
        })
        .forUpdate()
        .first();

      if (!message) {
        throw new NotFoundException('Message not found');
      }


      if (message.deletedAt !== null) {
        throw new BadRequestException(
          'Cannot edit a deleted message',
        );
      }


      if (message.type === 'system') {
        throw new ForbiddenException(
          'System messages cannot be edited',
        );
      }


      if (message.authorId !== userId) {
        throw new ForbiddenException(
          'You can only edit your own messages',
        );
      }


      const updatedMessage = await tx.orm.public.Message
        .where({
          id: messageId,
          channelId,
        })
        .update({
          content: dto.content,
          editedAt: new Date(),
        });

      return {
        message: 'Message updated successfully',
        data: updatedMessage,
      };
    });
  }




  async remove(
    communityId: string,
    channelId: string,
    messageId: string,
    userId: string,
  ) {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }


    return this.prisma.db.transaction(async (tx) => {
      const message = await tx.orm.public.Message
        .where({
          id: messageId,
          channelId,
        })
        .forUpdate()
        .first();

      if (!message) {
        throw new NotFoundException('Message not found');
      }


      if (message.deletedAt !== null) {
        throw new BadRequestException(
          'Message has already been deleted',
        );
      }


      if (message.type === 'system') {
        throw new ForbiddenException(
          'System messages cannot be deleted',
        );
      }



      if (message.authorId !== userId) {
        const canManage = await this.permissionEvaluator.hasPermission({
          userId,
          communityId,
          permission: 'message.manage',
          channelId,
        });

        if (!canManage) {
          throw new ForbiddenException(
            'You do not have permission to delete this message',
          );
        }
      }


      await tx.orm.public.Message
        .where({
          id: messageId,
          channelId,
        })
        .update({
          deletedAt: new Date(),
          content: null,
        });

      return {
        message: 'Message deleted successfully',
      };
    });
  }



  async addReaction(
    communityId: string,
    channelId: string,
    messageId: string,
    userId: string,
    dto: CreateMessageReactionDto,
  ) {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }


    const canReact = await this.permissionEvaluator.hasPermission({
      userId,
      communityId,
      permission: 'message.react',
      channelId,
    });

    if (!canReact) {
      throw new ForbiddenException(
        'You do not have permission to react to messages',
      );
    }

    return this.prisma.db.transaction(async (tx) => {

      const message = await tx.orm.public.Message
        .where({
          id: messageId,
          channelId,
        })
        .forUpdate()
        .first();

      if (!message) {
        throw new NotFoundException('Message not found');
      }

      if (message.deletedAt !== null) {
        throw new BadRequestException(
          'Cannot react to a deleted message',
        );
      }


      const existingReaction = await tx.orm.public.MessageReaction
        .where({
          messageId,
          userId,
          emoji: dto.emoji,
        })
        .first();

      if (existingReaction) {
        throw new BadRequestException(
          'You have already reacted with this emoji',
        );
      }


      const reaction = await tx.orm.public.MessageReaction.create({
        messageId,
        userId,
        emoji: dto.emoji,
      });

      return {
        message: 'Reaction added successfully',
        data: reaction,
      };
    });
  }



  async removeReaction(
    communityId: string,
    channelId: string,
    messageId: string,
    userId: string,
    dto: CreateMessageReactionDto,
  ) {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }


    const canReact = await this.permissionEvaluator.hasPermission({
      userId,
      communityId,
      permission: 'message.react',
      channelId,
    });

    if (!canReact) {
      throw new ForbiddenException(
        'You do not have permission to remove reactions',
      );
    }

    return this.prisma.db.transaction(async (tx) => {

      const message = await tx.orm.public.Message
        .where({
          id: messageId,
          channelId,
        })
        .forUpdate()
        .first();

      if (!message) {
        throw new NotFoundException('Message not found');
      }

      if (message.deletedAt !== null) {
        throw new BadRequestException(
          'Cannot remove reaction from a deleted message',
        );
      }


      const reaction = await tx.orm.public.MessageReaction
        .where({
          messageId,
          userId,
          emoji: dto.emoji,
        })
        .first();

      if (!reaction) {
        throw new NotFoundException(
          'Reaction not found',
        );
      }


      await tx.orm.public.MessageReaction
        .where({
          id: reaction.id,
          userId,
        })
        .deleteAll();

      return {
        message: 'Reaction removed successfully',
      };
    });
  }


  async findReactions(
    communityId: string,
    channelId: string,
    messageId: string,
    userId: string,
  ) {

    const member = await this.prisma.db.orm.public.CommunityMember
      .where({
        communityId,
        userId,
        status: 'active',
      })
      .first();

    if (!member) {
      throw new ForbiddenException(
        'You must be an active community member',
      );
    }


    const channel = await this.prisma.db.orm.public.Channel
      .where({
        id: channelId,
        communityId,
      })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }


    if (channel.isPrivate) {
      const canView = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!canView) {
        throw new ForbiddenException(
          'You do not have access to this channel',
        );
      }
    }


    const message = await this.prisma.db.orm.public.Message
      .where({
        id: messageId,
        channelId,
        deletedAt: null,
      })
      .first();

    if (!message) {
      throw new NotFoundException('Message not found');
    }


    const reactions = await this.prisma.db.orm.public.MessageReaction
      .where({
        messageId,
      })
      .all();


    const groupedReactions = new Map<
      string,
      { emoji: string; count: number; reactedByMe: boolean }
    >();

    for (const reaction of reactions) {
      const existing = groupedReactions.get(reaction.emoji);

      if (existing) {
        existing.count += 1;

        if (reaction.userId === userId) {
          existing.reactedByMe = true;
        }
      } else {
        groupedReactions.set(reaction.emoji, {
          emoji: reaction.emoji,
          count: 1,
          reactedByMe: reaction.userId === userId,
        });
      }
    }

    return {
      message: 'Reactions retrieved successfully',
      data: Array.from(groupedReactions.values()),
    };
  }


}
