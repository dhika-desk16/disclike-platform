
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

@Controller('community')
export class CommunityController {
  constructor(private readonly communityService: CommunityService) { }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateCommunityDto,
  ) {
    return this.communityService.create(request.user.id, dto);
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



}
