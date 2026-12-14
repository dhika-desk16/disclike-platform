
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { MessageService } from './message.service.js';
import { CreateMessageDto } from './dto/create-message.dto.js';
import { UpdateMessageDto } from './dto/update-message.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.js';
import { CreateMessageReactionDto } from './dto/create-message-reaction.dto.js';

@Controller('community/:communityId/channels/:channelId/messages')
@UseGuards(JwtAuthGuard)
export class MessageController {
  constructor(
    private readonly messageService: MessageService,
  ) { }


  @Post()
  create(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messageService.create(
      communityId,
      channelId,
      request.user.id,
      dto,
    );
  }



  @Get()
  findAll(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Req() request: AuthenticatedRequest,
    @Query('limit') rawLimit?: string,
  ) {

    const limit = rawLimit === undefined ? 50 : Number(rawLimit);


    return this.messageService.findAll(
      communityId,
      channelId,
      request.user.id,
      limit,
    );
  }


  @Patch(':messageId')
  update(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateMessageDto,
  ) {
    return this.messageService.update(
      communityId,
      channelId,
      messageId,
      request.user.id,
      dto,
    );
  }

  @Delete(':messageId')
  remove(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.messageService.remove(
      communityId,
      channelId,
      messageId,
      request.user.id,
    );
  }

  @Post(':messageId/reactions')
  addReaction(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateMessageReactionDto,
  ) {
    return this.messageService.addReaction(
      communityId,
      channelId,
      messageId,
      request.user.id,
      dto,
    );
  }



  @Delete(':messageId/reactions')
  removeReaction(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateMessageReactionDto,
  ) {
    return this.messageService.removeReaction(
      communityId,
      channelId,
      messageId,
      request.user.id,
      dto,
    );
  }


  @Get(':messageId/reactions')
  findReactions(
    @Param('communityId') communityId: string,
    @Param('channelId') channelId: string,
    @Param('messageId') messageId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.messageService.findReactions(
      communityId,
      channelId,
      messageId,
      request.user.id,
    );
  }


}
