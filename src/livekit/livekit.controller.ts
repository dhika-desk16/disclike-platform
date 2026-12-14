import {
  BadRequestException,
  Controller,
  ForbiddenException,
  NotFoundException,
  Post,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';

import { LiveKitService } from './livekit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PermissionEvaluatorService } from '../authorization/services/permission-evaluator.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.js';
import { CreateLiveKitTokenDto } from './dto/create-livekit-token.dto.js';

@Controller('livekit')
@UseGuards(JwtAuthGuard)
export class LiveKitController {
  constructor(
    private readonly liveKitService: LiveKitService,
    private readonly prisma: PrismaService,
    private readonly permissionEvaluator: PermissionEvaluatorService,
  ) {}

  @Post('token')
  async createToken(
    @Body() dto: CreateLiveKitTokenDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const { communityId, channelId } = dto;
    const userId = request.user.id;

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }

    const channel = await this.prisma.db.orm.public.Channel
      .where({ id: channelId, communityId })
      .first();

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    if (channel.type !== 'voice') {
      throw new BadRequestException('Channel is not a voice channel');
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

    if (channel.isPrivate) {
      const allowed = await this.permissionEvaluator.hasPermission({
        userId,
        communityId,
        permission: 'channel.view',
        channelId,
      });

      if (!allowed) {
        throw new ForbiddenException(
          'You do not have permission to access this voice channel',
        );
      }
    }

    const roomName = `community:${communityId}:channel:${channelId}`;

    const token = await this.liveKitService.createAccessToken(
      userId,
      roomName,
      request.user.displayName,
    );

    return {
      message: 'LiveKit access token created successfully',
      serverUrl: this.liveKitService.getServerUrl(),
      token,
      roomName,
    };
  }
}
