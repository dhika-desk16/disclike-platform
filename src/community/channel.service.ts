import {
    Injectable,
    NotFoundException,
    ForbiddenException,
    BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { PermissionEvaluatorService } from '../authorization/services/permission-evaluator.service.js';
import { CreateChannelDto } from './dto/create-channel.dto.js';
import { UpdateChannelDto } from './dto/update-channel.dto.js';
import { CreateChannelCategoryDto } from './dto/create-channel-category.dto.js';
import { UpdateChannelCategoryDto } from './dto/update-channel-category.dto.js';

@Injectable()
export class ChannelService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly permissionEvaluator: PermissionEvaluatorService,
    ) { }


    async createChannel(
        communityId: string,
        userId: string,
        dto: CreateChannelDto,
    ) {

        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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


        if (dto.categoryId) {
            const category = await this.prisma.db.orm.public.ChannelCategory
                .where({
                    id: dto.categoryId,
                    communityId,
                })
                .first();

            if (!category) {
                throw new BadRequestException(
                    'Category does not belong to this community',
                );
            }
        }


        const channel = await this.prisma.db.orm.public.Channel.create({
            communityId,
            categoryId: dto.categoryId ?? null,
            name: dto.name,
            description: dto.description ?? null,
            type: dto.type ?? 'text',
            position: dto.position ?? 0,
            isPrivate: dto.isPrivate ?? false,
        });

        return {
            message: 'Channel created successfully',
            channel,
        };
    }


    async findChannels(communityId: string, userId: string) {

        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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


        const channels = await this.prisma.db.orm.public.Channel
            .where({ communityId })
            .all();

        const categories = await this.prisma.db.orm.public.ChannelCategory
            .where({ communityId })
            .all();


        const categoryPositions = new Map(
            categories.map((category) => [
                category.id,
                category.position,
            ]),
        );


        const visibleChannels = [];

        for (const channel of channels) {

            if (!channel.isPrivate) {
                visibleChannels.push(channel);
                continue;
            }


            const allowed = await this.permissionEvaluator.hasPermission({
                userId,
                communityId,
                permission: 'channel.view',
                channelId: channel.id,
            });

            if (allowed) {
                visibleChannels.push(channel);
            }
        }


        visibleChannels.sort((a, b) => {
            const categoryA = a.categoryId
                ? categoryPositions.get(a.categoryId) ?? Number.MAX_SAFE_INTEGER
                : Number.MAX_SAFE_INTEGER;

            const categoryB = b.categoryId
                ? categoryPositions.get(b.categoryId) ?? Number.MAX_SAFE_INTEGER
                : Number.MAX_SAFE_INTEGER;

            return categoryA - categoryB || a.position - b.position;
        });

        return {
            message: 'Channels retrieved successfully',
            channels: visibleChannels,
        };
    }

    async updateChannel(
        communityId: string,
        channelId: string,
        userId: string,
        dto: UpdateChannelDto,
    ) {

        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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


        const channel = await this.prisma.db.orm.public.Channel
            .where({
                id: channelId,
                communityId,
            })
            .first();

        if (!channel) {
            throw new NotFoundException('Channel not found');
        }


        const allowed = await this.permissionEvaluator.hasPermission({
            userId,
            communityId,
            permission: 'channel.manage',
            channelId,
        });

        if (!allowed) {
            throw new ForbiddenException(
                'You do not have permission to manage this channel',
            );
        }


        if (dto.categoryId) {
            const category = await this.prisma.db.orm.public.ChannelCategory
                .where({
                    id: dto.categoryId,
                    communityId,
                })
                .first();

            if (!category) {
                throw new BadRequestException(
                    'Category does not belong to this community',
                );
            }
        }


        const updateData = Object.fromEntries(
            Object.entries(dto).filter(([_, value]) => value !== undefined),
        );

        await this.prisma.db.orm.public.Channel
            .where({
                id: channelId,
                communityId,
            })
            .update(updateData);


        const updatedChannel = await this.prisma.db.orm.public.Channel
            .where({
                id: channelId,
                communityId,
            })
            .first();

        return {
            message: 'Channel updated successfully',
            channel: updatedChannel,
        };
    }
    async deleteChannel(
        communityId: string,
        channelId: string,
        userId: string,
    ) {

        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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


        const channel = await this.prisma.db.orm.public.Channel
            .where({
                id: channelId,
                communityId,
            })
            .first();

        if (!channel) {
            throw new NotFoundException('Channel not found');
        }


        const allowed = await this.permissionEvaluator.hasPermission({
            userId,
            communityId,
            permission: 'channel.manage',
            channelId,
        });

        if (!allowed) {
            throw new ForbiddenException(
                'You do not have permission to manage this channel',
            );
        }


        await this.prisma.db.orm.public.Channel
            .where({
                id: channelId,
                communityId,
            })
            .deleteAll();

        return {
            message: 'Channel deleted successfully',
        };
    }

    async createCategory(
        communityId: string,
        userId: string,
        dto: CreateChannelCategoryDto,
    ) {

        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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

        const allowed = await this.permissionEvaluator.hasPermission({
            userId,
            communityId,
            permission: 'channel.manage',
        });

        if (!allowed) {
            throw new ForbiddenException(
                'You do not have permission to manage channel categories',
            );
        }

        const category = await this.prisma.db.orm.public.ChannelCategory.create({
            communityId,
            name: dto.name,
            position: dto.position ?? 0,
        });

        return {
            message: 'Channel category created successfully',
            category,
        };
    }

    async findCategories(
        communityId: string,
        userId: string,
    ) {
        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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

        const categories = await this.prisma.db.orm.public.ChannelCategory
            .where({ communityId })
            .all();


        categories.sort((a, b) => a.position - b.position);

        return {
            message: 'Channel categories retrieved successfully',
            categories,
        };
    }

    async updateCategory(
        communityId: string,
        categoryId: string,
        userId: string,
        dto: UpdateChannelCategoryDto,
    ) {

        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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

        const category = await this.prisma.db.orm.public.ChannelCategory
            .where({
                id: categoryId,
                communityId,
            })
            .first();

        if (!category) {
            throw new NotFoundException('Channel category not found');
        }

        const allowed = await this.permissionEvaluator.hasPermission({
            userId,
            communityId,
            permission: 'channel.manage',
        });

        if (!allowed) {
            throw new ForbiddenException(
                'You do not have permission to manage channel categories',
            );
        }


        const updateData = Object.fromEntries(
            Object.entries(dto).filter(([_, value]) => value !== undefined),
        );

        await this.prisma.db.orm.public.ChannelCategory
            .where({
                id: categoryId,
                communityId,
            })
            .update(updateData);

        const updatedCategory = await this.prisma.db.orm.public.ChannelCategory
            .where({
                id: categoryId,
                communityId,
            })
            .first();

        return {
            message: 'Channel category updated successfully',
            category: updatedCategory,
        };
    }
    
    async deleteCategory(
        communityId: string,
        categoryId: string,
        userId: string,
    ) {
        const community = await this.prisma.db.orm.public.Community
            .where({ id: communityId })
            .first();

        if (!community) {
            throw new NotFoundException('Community not found');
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

        const category = await this.prisma.db.orm.public.ChannelCategory
            .where({
                id: categoryId,
                communityId,
            })
            .first();

        if (!category) {
            throw new NotFoundException('Channel category not found');
        }

        const allowed = await this.permissionEvaluator.hasPermission({
            userId,
            communityId,
            permission: 'channel.manage',
        });

        if (!allowed) {
            throw new ForbiddenException(
                'You do not have permission to manage channel categories',
            );
        }

        await this.prisma.db.orm.public.ChannelCategory
            .where({
                id: categoryId,
                communityId,
            })
            .deleteAll();

        return {
            message: 'Channel category deleted successfully',
        };
    }
}