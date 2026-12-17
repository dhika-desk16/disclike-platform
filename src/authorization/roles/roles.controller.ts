
import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Patch,
    Post,
    UseGuards,
} from '@nestjs/common';

import { Permissions } from '../decorators/permissions.decorator.js';
import { PermissionsGuard } from '../guards/permissions.guard.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { RolesService } from './roles.service.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
@Controller('communities/:communityId/roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
    constructor(private readonly rolesService: RolesService) { }

    @Post()
    @Permissions('role.create')
    create(
        @Param('communityId') communityId: string,
        @Body() dto: CreateRoleDto,
    ) {
        return this.rolesService.create(communityId, dto);
    }

    @Get()
    @Permissions('role.view')
    findAll(@Param('communityId') communityId: string) {
        return this.rolesService.findAll(communityId);
    }

    @Patch(':roleId')
    @Permissions('role.manage')
    update(
        @Param('communityId') communityId: string,
        @Param('roleId') roleId: string,
        @Body() dto: UpdateRoleDto,
    ) {
        return this.rolesService.update(communityId, roleId, dto);
    }

    @Delete(':roleId')
    @Permissions('role.manage')
    remove(
        @Param('communityId') communityId: string,
        @Param('roleId') roleId: string,
    ) {
        return this.rolesService.remove(communityId, roleId);
    }
}