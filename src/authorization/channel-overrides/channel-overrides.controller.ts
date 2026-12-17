
import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Patch,
    Post,
    Req,
    UseGuards,
} from '@nestjs/common';

import type { AuthenticatedRequest } from '../../auth/interfaces/authenticated-request.interface.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { ChannelOverrideDto } from './dto/channel-override.dto.js';
import { ChannelOverridesService } from './channel-overrides.service.js';

@Controller('community/:communityId/channels/:channelId/overrides')
@UseGuards(JwtAuthGuard)
export class ChannelOverridesController {
    constructor(
        private readonly channelOverridesService: ChannelOverridesService,
    ) { }


    @Post()
    create(
        @Param('communityId') communityId: string,
        @Param('channelId') channelId: string,
        @Req() request: AuthenticatedRequest,
        @Body() dto: ChannelOverrideDto,
    ) {
        return this.channelOverridesService.create(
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
    ) {
        return this.channelOverridesService.findAll(
            communityId,
            channelId,
            request.user.id,
        );
    }


    @Patch(':roleId')
    update(
        @Param('communityId') communityId: string,
        @Param('channelId') channelId: string,
        @Param('roleId') roleId: string,
        @Req() request: AuthenticatedRequest,
        @Body() dto: ChannelOverrideDto,
    ) {
        return this.channelOverridesService.update(
            communityId,
            channelId,
            roleId,
            request.user.id,
            dto,
        );
    }


    @Delete(':roleId')
    remove(
        @Param('communityId') communityId: string,
        @Param('channelId') channelId: string,
        @Param('roleId') roleId: string,
        @Req() request: AuthenticatedRequest,
    ) {
        return this.channelOverridesService.remove(
            communityId,
            channelId,
            roleId,
            request.user.id,
        );
    }
}
