
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
  UseGuards,
  DefaultValuePipe,
  ParseIntPipe,
  Query,
  UseInterceptors,
  BadRequestException,
  UploadedFile,
  Res,
  StreamableFile,
} from '@nestjs/common';

import { CommunityService } from './community.service.js';
import { CreateCommunityDto } from './dto/create-community.dto.js';
import { UpdateCommunityDto } from './dto/update-community.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';
import { PermissionsGuard } from '../authorization/guards/permissions.guard.js';
import { Permissions } from '../authorization/decorators/permissions.decorator.js';
import { FindJoinRequestsDto } from './dto/find-join-requests.dto.js';
import { CreateChannelDto } from './dto/create-channel.dto.js';
import { ChannelService } from './channel.service.js';
import { UpdateChannelDto } from './dto/update-channel.dto.js';
import { CreateChannelCategoryDto } from './dto/create-channel-category.dto.js';
import { UpdateChannelCategoryDto } from './dto/update-channel-category.dto.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { getCommunityUploadDirectory } from './storage/community-storage.service.js';
import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Express, Response } from 'express';


@Controller('community')
export class CommunityController {
  constructor(
    private readonly communityService: CommunityService,
    private readonly channelService: ChannelService
  ) { }


  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, callback) => {
          const directory = getCommunityUploadDirectory();

          mkdir(directory, { recursive: true })
            .then(() => callback(null, directory))
            .catch((error: Error) => callback(error, directory));
        },
        filename: (_req, _file, callback) => {
          callback(null, randomUUID());
        },
      }),
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
      },
      fileFilter: (_req, file, callback) => {
        const allowedMimeTypes = [
          'image/jpeg',
          'image/png',
          'image/gif',
          'image/webp',
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
          callback(
            new BadRequestException('Unsupported community image type'),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateCommunityDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.communityService.create(
      request.user.id,
      dto,
      file,
    );
  }


  @Get(':communityId/icon')
  @UseGuards(JwtAuthGuard)
  async getCommunityIcon(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const image = await this.communityService.getCommunityIcon(
      communityId,
      request.user.id,
    );

    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');

    return new StreamableFile(image.buffer, {
      type: image.mimeType,
      disposition: 'inline',
      length: image.buffer.length,
    });
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  findMyCommunities(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.findMyCommunities(
      request.user.id,
    );
  }

  @Post(':communityId/join')
  @UseGuards(JwtAuthGuard)
  join(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.join(
      communityId,
      request.user.id,
    );
  }


  @Post(':communityId/leave')
  @UseGuards(JwtAuthGuard)
  leave(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.leave(
      communityId,
      request.user.id,
    );
  }


  @Get('public')
  @UseGuards(JwtAuthGuard)
  findPublicCommunities(
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
  ) {
    return this.communityService.findPublicCommunities(limit);
  }



  @Get(':communityId')
  @UseGuards(JwtAuthGuard)
  findOne(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.findOne(
      communityId,
      request.user.id,
    );
  }

  @Get(':communityId/members')
  @UseGuards(JwtAuthGuard)
  findMembers(
    @Param('communityId') communityId: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.findMembers(
      communityId,
      request.user.id,
      limit,
      offset,
    );
  }


  @Patch(':communityId')
  @UseGuards(JwtAuthGuard)
  updateCommunity(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateCommunityDto,
  ) {
    return this.communityService.updateCommunity(
      communityId,
      request.user.id,
      dto,
    );
  }


  @Post(':communityId/invitations')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('invitation.create')
  createInvitation(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.communityService.createInvitation(
      communityId,
      request.user.id,
      dto,
    );
  }


  @Get(':communityId/invitations')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('invitation.view')
  findInvitations(
    @Param('communityId') communityId: string,
  ) {
    return this.communityService.findInvitations(communityId);
  }


  @Patch(':communityId/invitations/:invitationId/revoke')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('invitation.manage')
  revokeInvitation(
    @Param('communityId') communityId: string,
    @Param('invitationId') invitationId: string,
  ) {
    return this.communityService.revokeInvitation(
      communityId,
      invitationId,
    );
  }

  @Post('invitations/:code/join')
  @UseGuards(JwtAuthGuard)
  joinWithInvitation(
    @Param('code') code: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.joinWithInvitation(
      code,
      request.user.id,
    );
  }


  @Get(':communityId/join-requests')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('invitation.view')
  findJoinRequests(
    @Param('communityId') communityId: string,
    @Query() query: FindJoinRequestsDto,
  ) {
    return this.communityService.findJoinRequests(
      communityId,
      query.status,
    );
  }


  @Patch(':communityId/join-requests/:requestId/approve')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('invitation.manage')
  approveJoinRequest(
    @Param('communityId') communityId: string,
    @Param('requestId') requestId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.approveJoinRequest(
      communityId,
      requestId,
      request.user.id,
    );
  }



  @Patch(':communityId/join-requests/:requestId/reject')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('invitation.manage')
  rejectJoinRequest(
    @Param('communityId') communityId: string,
    @Param('requestId') requestId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.rejectJoinRequest(
      communityId,
      requestId,
      request.user.id,
    );
  }

  @Patch(':communityId/join-requests/:requestId/cancel')
  @UseGuards(JwtAuthGuard)
  cancelJoinRequest(
    @Param('communityId') communityId: string,
    @Param('requestId') requestId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.cancelJoinRequest(
      communityId,
      requestId,
      request.user.id,
    );
  }


  @Post(':communityId/channels')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('channel.create')
  createChannel(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateChannelDto,
  ) {
    return this.channelService.createChannel(
      communityId,
      request.user.id,
      dto,
    );
  }

  @Get(':communityId/channels')
  @UseGuards(JwtAuthGuard)
  findChannels(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.channelService.findChannels(
      communityId,
      request.user.id,
    );
  }


  @Patch(':communityId/channels/:channelId')
  @UseGuards(JwtAuthGuard)
  updateChannel(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateChannelDto,
  ) {
    return this.channelService.updateChannel(
      communityId,
      channelId,
      request.user.id,
      dto,
    );
  }


  @Delete(':communityId/channels/:channelId')
  @UseGuards(JwtAuthGuard)
  deleteChannel(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.channelService.deleteChannel(
      communityId,
      channelId,
      request.user.id,
    );
  }

  @Post(':communityId/channel-categories')
  @UseGuards(JwtAuthGuard)
  createCategory(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateChannelCategoryDto,
  ) {
    return this.channelService.createCategory(
      communityId,
      request.user.id,
      dto,
    );
  }

  @Get(':communityId/channel-categories')
  @UseGuards(JwtAuthGuard)
  findCategories(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.channelService.findCategories(
      communityId,
      request.user.id,
    );
  }


  @Patch(':communityId/channel-categories/:categoryId')
  @UseGuards(JwtAuthGuard)
  updateCategory(
    @Param('communityId') communityId: string,
    @Param('categoryId') categoryId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateChannelCategoryDto,
  ) {
    return this.channelService.updateCategory(
      communityId,
      categoryId,
      request.user.id,
      dto,
    );
  }


  @Delete(':communityId/channel-categories/:categoryId')
  @UseGuards(JwtAuthGuard)
  deleteCategory(
    @Param('communityId') communityId: string,
    @Param('categoryId') categoryId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.channelService.deleteCategory(
      communityId,
      categoryId,
      request.user.id,
    );
  }


  @Delete(':communityId')
  @UseGuards(JwtAuthGuard)
  deleteCommunity(
    @Param('communityId') communityId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.communityService.deleteCommunity(
      communityId,
      request.user.id,
    );
  }

}
