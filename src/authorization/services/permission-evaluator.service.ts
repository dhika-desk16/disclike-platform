
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface EvaluatePermissionInput {
    userId: string;
    communityId: string;
    permission: string;
    channelId?: string;
}

@Injectable()
export class PermissionEvaluatorService {
    constructor(private readonly prisma: PrismaService) { }

    async hasPermission(
        input: EvaluatePermissionInput,
    ): Promise<boolean> {
        const { userId, communityId, permission, channelId } = input;


        const member = await this.prisma.db.orm.public.CommunityMember
            .where({
                userId,
                communityId,
                status: 'active',
            })
            .first();

        if (!member) {
            return false;
        }


        const permissionRecord = await this.prisma.db.orm.public.Permission
            .where({ code: permission })
            .first();

        if (!permissionRecord) {
            return false;
        }


        const assignments = await this.prisma.db.orm.public.MemberRole
            .where({ memberId: member.id })
            .all();


        const roleIds: string[] = [];

        for (const assignment of assignments) {
            const role = await this.prisma.db.orm.public.Role
                .where({ id: assignment.roleId })
                .first();

            if (role && role.communityId === communityId) {
                roleIds.push(role.id);
            }
        }


        let hasBasePermission = false;

        for (const roleId of roleIds) {
            const rolePermission =
                await this.prisma.db.orm.public.RolePermission
                    .where({
                        roleId,
                        permissionId: permissionRecord.id,
                    })
                    .first();

            if (rolePermission) {
                hasBasePermission = true;
                break;
            }
        }


        if (!channelId) {
            return hasBasePermission;
        }


        const channel = await this.prisma.db.orm.public.Channel
            .where({ id: channelId })
            .first();

        if (!channel || channel.communityId !== communityId) {
            return false;
        }


        let hasAllowOverride = false;
        let hasDenyOverride = false;

        for (const roleId of roleIds) {
            const override =
                await this.prisma.db.orm.public.ChannelRoleOverride
                    .where({
                        channelId,
                        roleId,
                    })
                    .first();

            if (!override) {
                continue;
            }

            const overridePermission =
                await this.prisma.db.orm.public.ChannelRoleOverridePermission
                    .where({
                        overrideId: override.id,
                        permissionId: permissionRecord.id,
                    })
                    .first();

            if (!overridePermission) {
                continue;
            }

            if (overridePermission.effect === 'allow') {
                hasAllowOverride = true;
            }

            if (overridePermission.effect === 'deny') {
                hasDenyOverride = true;
            }
        }


        if (hasAllowOverride) {
            return true;
        }


        if (hasDenyOverride) {
            return false;
        }


        return hasBasePermission;
    }
}
