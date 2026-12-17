
import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface.js';

import { DirectMessageService } from './direct-message.service.js';
import { CreateConversationDto } from './dto/create-conversation.dto.js';
import { CreateDirectMessageDto } from './dto/create-direct-message.dto.js';
import { UpdateDirectMessageDto } from './dto/update-direct-message.dto.js';
import { FindDirectMessagesDto } from './dto/find-direct-messages.dto.js';
import { EventsGateway } from '../events/events.gateway.js';

@Controller('direct/conversations')
@UseGuards(JwtAuthGuard)
export class DirectMessageController {
    constructor(
        private readonly directMessageService: DirectMessageService,
        private readonly eventsGateway: EventsGateway,
    ) { }

    @Get()
    findConversations(@Req() request: AuthenticatedRequest) {
        return this.directMessageService.findConversations(
            request.user.id,
        );
    }

    @Post()
    createConversation(
        @Req() request: AuthenticatedRequest,
        @Body() dto: CreateConversationDto,
    ) {
        return this.directMessageService.createConversation(
            request.user.id,
            dto.userId,
        );
    }

    @Get(':conversationId/messages')
    findMessages(
        @Req() request: AuthenticatedRequest,
        @Param('conversationId', ParseUUIDPipe) conversationId: string,
        @Query() dto: FindDirectMessagesDto,
    ) {
        return this.directMessageService.findMessages(
            request.user.id,
            conversationId,
            dto,
        );
    }

    @Post(':conversationId/messages')
    async createMessage(
        @Req() request: AuthenticatedRequest,
        @Param('conversationId', ParseUUIDPipe) conversationId: string,
        @Body() dto: CreateDirectMessageDto,
    ) {
        const result = await this.directMessageService.createMessage(
            request.user.id,
            conversationId,
            dto,
        );

        this.eventsGateway.emitDirectMessageCreated(
            conversationId,
            result.data,
        );

        return result;
    }

    @Patch(':conversationId/messages/:messageId')
    async updateMessage(
        @Req() request: AuthenticatedRequest,
        @Param('conversationId', ParseUUIDPipe) conversationId: string,
        @Param('messageId', ParseUUIDPipe) messageId: string,
        @Body() dto: UpdateDirectMessageDto,
    ) {
        const result = await this.directMessageService.updateMessage(
            request.user.id,
            conversationId,
            messageId,
            dto,
        );

        this.eventsGateway.emitDirectMessageUpdated(
            conversationId,
            result.data,
        );

        return result;
    }
    @Delete(':conversationId/messages/:messageId')
    async removeMessage(
        @Req() request: AuthenticatedRequest,
        @Param('conversationId', ParseUUIDPipe) conversationId: string,
        @Param('messageId', ParseUUIDPipe) messageId: string,
    ) {
        const result = await this.directMessageService.removeMessage(
            request.user.id,
            conversationId,
            messageId,
        );

        this.eventsGateway.emitDirectMessageDeleted(
            conversationId,
            messageId,
        );

        return result;
    }
}
