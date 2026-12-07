
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { PermissionEvaluatorService } from '../services/permission-evaluator.service.js';
import { ChannelOverrideDto } from './dto/channel-override.dto.js';

@Injectable()
export class ChannelOverridesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly permissionEvaluator: PermissionEvaluatorService,
    ) { }


    private async validateAccess(
        communityId: string,
        channelId: string,
        userId: string,
    ) {
        const channel = await this.prisma.db.orm.public.Channel
            .where({ id: channelId, communityId })
            .first();

        if (!channel) {
            throw new NotFoundException('Channel not found');
        }

        const allowed = await this.permissionEvaluator.hasPermission({
            userId,
            communityId,
            channelId,
            permission: 'channel.manage',
        });

        if (!allowed) {
            throw new ForbiddenException(
                'You do not have permission to manage channel overrides',
            );
        }

        return channel;
    }


    private async validateRoleAndPermissions(
        communityId: string,
        dto: ChannelOverrideDto,
    ) {
        const role = await this.prisma.db.orm.public.Role
            .where({ id: dto.roleId, communityId })
            .first();

        if (!role) {
            throw new NotFoundException('Role not found in this community');
        }

        const permissionCodes = dto.permissions.map(
            (item) => item.permission,
        );

        if (new Set(permissionCodes).size !== permissionCodes.length) {
            throw new BadRequestException(
                'Duplicate permissions are not allowed',
            );
        }

        const permissionRecords = [];

        for (const code of permissionCodes) {
            const permission = await this.prisma.db.orm.public.Permission
                .where({ code })
                .first();

            if (!permission) {
                throw new BadRequestException(
                    `Permission '${code}' does not exist`,
                );
            }

            permissionRecords.push(permission);
        }

        return permissionRecords;
    }


    async create(
        communityId: string,
        channelId: string,
        userId: string,
        dto: ChannelOverrideDto,
    ) {
        await this.validateAccess(communityId, channelId, userId);

        const permissionRecords =
            await this.validateRoleAndPermissions(communityId, dto);

        const existing = await this.prisma.db.orm.public.ChannelRoleOverride
            .where({ channelId, roleId: dto.roleId })
            .first();

        if (existing) {
            throw new ConflictException(
                'Channel override already exists for this role',
            );
        }

        return this.prisma.db.transaction(async (tx) => {
            const override = await tx.orm.public.ChannelRoleOverride.create({
                channelId,
                roleId: dto.roleId,
            });

            for (let index = 0; index < permissionRecords.length; index++) {
                await tx.orm.public.ChannelRoleOverridePermission.create({
                    overrideId: override.id,
                    permissionId: permissionRecords[index].id,
                    effect: dto.permissions[index].effect,
                });
            }

            return {
                message: 'Channel override created successfully',
                overrideId: override.id,
                roleId: dto.roleId,
                permissions: dto.permissions,
            };
        });
    }


    async findAll(
        communityId: string,
        channelId: string,
        userId: string,
    ) {
        await this.validateAccess(communityId, channelId, userId);

        const overrides = await this.prisma.db.orm.public.ChannelRoleOverride
            .where({ channelId })
            .all();

        const results = [];

        for (const override of overrides) {
            const role = await this.prisma.db.orm.public.Role
                .where({ id: override.roleId })
                .first();

            const overridePermissions =
                await this.prisma.db.orm.public.ChannelRoleOverridePermission
                    .where({ overrideId: override.id })
                    .all();

            const permissions = [];

            for (const item of overridePermissions) {
                const permission = await this.prisma.db.orm.public.Permission
                    .where({ id: item.permissionId })
                    .first();

                if (permission) {
                    permissions.push({
                        permission: permission.code,
                        effect: item.effect,
                    });
                }
            }

            results.push({
                id: override.id,
                roleId: override.roleId,
                roleName: role?.name ?? null,
                permissions,
            });
        }

        return {
            message: 'Channel overrides retrieved successfully',
            overrides: results,
        };
    }


    async update(
        communityId: string,
        channelId: string,
        roleId: string,
        userId: string,
        dto: ChannelOverrideDto,
    ) {
        await this.validateAccess(communityId, channelId, userId);

        if (dto.roleId !== roleId) {
            throw new BadRequestException(
                'Role ID in request body does not match URL parameter',
            );
        }

        const override = await this.prisma.db.orm.public.ChannelRoleOverride
            .where({ channelId, roleId })
            .first();

        if (!override) {
            throw new NotFoundException('Channel override not found');
        }

        const permissionRecords =
            await this.validateRoleAndPermissions(communityId, dto);

        return this.prisma.db.transaction(async (tx) => {
            await tx.orm.public.ChannelRoleOverridePermission
                .where({ overrideId: override.id })
                .deleteAll();

            for (let index = 0; index < permissionRecords.length; index++) {
                await tx.orm.public.ChannelRoleOverridePermission.create({
                    overrideId: override.id,
                    permissionId: permissionRecords[index].id,
                    effect: dto.permissions[index].effect,
                });
            }

            return {
                message: 'Channel override updated successfully',
                overrideId: override.id,
                roleId,
                permissions: dto.permissions,
            };
        });
    }


    async remove(
        communityId: string,
        channelId: string,
        roleId: string,
        userId: string,
    ) {
        await this.validateAccess(communityId, channelId, userId);

        const override = await this.prisma.db.orm.public.ChannelRoleOverride
            .where({ channelId, roleId })
            .first();

        if (!override) {
            throw new NotFoundException('Channel override not found');
        }

        await this.prisma.db.transaction(async (tx) => {
            await tx.orm.public.ChannelRoleOverridePermission
                .where({ overrideId: override.id })
                .deleteAll();

            await tx.orm.public.ChannelRoleOverride
                .where({ id: override.id })
                .deleteAll();
        });

        return {
            message: 'Channel override deleted successfully',
        };
    }
}
