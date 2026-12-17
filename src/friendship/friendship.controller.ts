
import {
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

import { FriendshipService } from './friendship.service.js';
import { FindFriendshipsDto } from './dto/find-friendships.dto.js';

@Controller('friendships')
@UseGuards(JwtAuthGuard)
export class FriendshipController {
  constructor(
    private readonly friendshipService: FriendshipService,
  ) {}

  @Post('requests/:userId')
  sendRequest(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.sendRequest(
      request.user.id,
      userId,
    );
  }

  @Get()
  findFriends(
    @Req() request: AuthenticatedRequest,
    @Query() dto: FindFriendshipsDto,
  ) {
    return this.friendshipService.findFriends(
      request.user.id,
      dto,
    );
  }

  @Get('requests/incoming')
  findIncoming(
    @Req() request: AuthenticatedRequest,
    @Query() dto: FindFriendshipsDto,
  ) {
    return this.friendshipService.findIncoming(
      request.user.id,
      dto,
    );
  }

  @Get('requests/outgoing')
  findOutgoing(
    @Req() request: AuthenticatedRequest,
    @Query() dto: FindFriendshipsDto,
  ) {
    return this.friendshipService.findOutgoing(
      request.user.id,
      dto,
    );
  }

  @Patch('requests/:friendshipId/accept')
  acceptRequest(
    @Param('friendshipId', ParseUUIDPipe) friendshipId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.respondToRequest(
      friendshipId,
      request.user.id,
      'accept',
    );
  }

  @Patch('requests/:friendshipId/reject')
  rejectRequest(
    @Param('friendshipId', ParseUUIDPipe) friendshipId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.respondToRequest(
      friendshipId,
      request.user.id,
      'reject',
    );
  }

  @Delete(':friendshipId')
  removeFriendship(
    @Param('friendshipId', ParseUUIDPipe) friendshipId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.removeFriendship(
      friendshipId,
      request.user.id,
    );
  }

  @Post('blocks/:userId')
  blockUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.blockUser(
      request.user.id,
      userId,
    );
  }

  @Get('blocks')
  findBlockedUsers(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.findBlockedUsers(
      request.user.id,
    );
  }

  @Delete('blocks/:userId')
  unblockUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.friendshipService.unblockUser(
      request.user.id,
      userId,
    );
  }
}
