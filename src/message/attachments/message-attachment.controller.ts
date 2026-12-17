
import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';

import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { getUploadDirectory } from './storage.service.js';

import { MessageAttachmentService } from './message-attachment.service.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';

import type { AuthenticatedRequest } from '../../auth/interfaces/authenticated-request.interface.js';
import type { Express, Response } from 'express';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/octet-stream',
];

@Controller('community/:communityId/channels/:channelId/messages')
@UseGuards(JwtAuthGuard)
export class MessageAttachmentController {
  constructor(
    private readonly attachmentService: MessageAttachmentService,
  ) {}

  @Post(':messageId/attachments')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, file, callback) => {
          const directory = getUploadDirectory();

          mkdir(directory, { recursive: true })
            .then(() => callback(null, directory))
            .catch((error: Error) => callback(error, directory));
        },
        filename: (req, file, callback) => {
          callback(null, randomUUID());
        },
      }),
      limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1,
      },
      fileFilter: (req, file, callback) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          callback(
            new BadRequestException('Unsupported file type'),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  upload(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.attachmentService.upload(
      communityId,
      channelId,
      messageId,
      request.user.id,
      file,
    );
  }

  @Get(':messageId/attachments/:attachmentId')
  async download(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const result = await this.attachmentService.getDownload(
      communityId,
      channelId,
      messageId,
      attachmentId,
      request.user.id,
    );

    const encodedFileName = encodeURIComponent(result.fileName);
    const fileSize = result.fileSize
      ? Number(result.fileSize)
      : undefined;

    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');

    return new StreamableFile(createReadStream(result.filePath), {
      type: result.mimeType,
      disposition: `attachment; filename*=UTF-8''${encodedFileName}`,
      length: fileSize,
    });
  }
}
