
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { PermissionEvaluatorService } from '../../authorization/services/permission-evaluator.service.js';
import { MessageService } from '../message.service.js';
import { StorageService } from './storage.service.js';

import type { Express } from 'express';

const MAX_ATTACHMENTS_PER_MESSAGE = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

@Injectable()
export class MessageAttachmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
    private readonly storageService: StorageService,
  ) {}

  async upload(
    communityId: string,
    channelId: string,
    messageId: string,
    userId: string,
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    await this.messageService.assertChannelAccess(
      communityId,
      channelId,
      userId,
    );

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

    if (message.type === 'system') {
      throw new ForbiddenException(
        'Attachments cannot be added to system messages',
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
          'You can only attach files to your own messages',
        );
      }
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      await this.storageService.delete(file.filename);
      throw new BadRequestException('File size must be between 1 byte and 10 MB');
    }

    let mimeType: string;

    try {
      mimeType = await this.storageService.validateUploadedFile(
        file.path,
        file.size,
      );
    } catch {
      await this.storageService.delete(file.filename);
      throw new BadRequestException(
        'Unsupported or invalid file content',
      );
    }

    try {
      const attachment = await this.prisma.db.transaction(async (tx) => {
        const lockedMessage = await tx.orm.public.Message
          .where({
            id: messageId,
            channelId,
          })
          .forUpdate()
          .first();

        if (!lockedMessage || lockedMessage.deletedAt !== null) {
          throw new NotFoundException('Message not found');
        }

        const existingAttachments = await tx.orm.public.MessageAttachment
          .where({ messageId })
          .all();

        if (existingAttachments.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
          throw new BadRequestException(
            `A message can have at most ${MAX_ATTACHMENTS_PER_MESSAGE} attachments`,
          );
        }

        return tx.orm.public.MessageAttachment.create({
          messageId,
          fileName: this.storageService.sanitizeFileName(file.originalname),
          fileUrl: file.filename,
          mimeType,
          fileSize: BigInt(file.size),
        });
      });

      return {
        message: 'Attachment uploaded successfully',
        data: {
          id: attachment.id,
          messageId: attachment.messageId,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          fileSize: attachment.fileSize?.toString() ?? null,
          createdAt: attachment.createdAt,
          downloadUrl:
            `/api/v1/community/${communityId}/channels/${channelId}/messages/${messageId}/attachments/${attachment.id}`,
        },
      };
    } catch (error) {
      await this.storageService.delete(file.filename);
      throw error;
    }
  }

  async getDownload(
    communityId: string,
    channelId: string,
    messageId: string,
    attachmentId: string,
    userId: string,
  ) {
    await this.messageService.assertChannelAccess(
      communityId,
      channelId,
      userId,
    );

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

    const attachment = await this.prisma.db.orm.public.MessageAttachment
      .where({
        id: attachmentId,
        messageId,
      })
      .first();

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    if (!attachment.fileUrl || !attachment.mimeType) {
      throw new NotFoundException('Attachment file is unavailable');
    }

    const filePath = await this.storageService.getAbsolutePath(
      attachment.fileUrl,
    );

    return {
      filePath,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      fileSize: attachment.fileSize,
    };
  }
}
