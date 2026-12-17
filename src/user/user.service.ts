
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { or } from '@prisma/orm-postgres/orm-client';

import { PrismaService } from '../prisma/prisma.service.js';
import type { SearchUsersDto } from './dto/search-users.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class UserService {
    constructor(private readonly prisma: PrismaService) { }

    async searchUsers(currentUserId: string, dto: SearchUsersDto) {
        const keyword = dto.q.trim();


        if (keyword.length < 2) {
            return {
                users: [],
                pagination: {
                    limit: dto.limit,
                    offset: dto.offset,
                },
            };
        }

        const users = await this.prisma.db.orm.public.User
            .where((user) =>
                or(
                    user.username.ilike(`%${keyword}%`),
                    user.displayName.ilike(`%${keyword}%`),
                ),
            )

            .where((user) => user.id.neq(currentUserId))

            .where((user) => user.disabledAt.isNull())

            .where((user) =>
                user.blocksInitiated.none((block) =>
                    block.blockedId.eq(currentUserId),
                ),
            )
            .where((user) =>
                user.blocksReceived.none((block) =>
                    block.blockerId.eq(currentUserId),
                ),
            )

            .orderBy([
                (user) => user.displayName.asc(),
                (user) => user.id.asc(),
            ])

            .select(
                'id',
                'username',
                'displayName',
                'avatarUrl',
                'bio',
            )
            .limit(dto.limit)
            .offset(dto.offset)
            .all();

        return {
            users,
            pagination: {
                limit: dto.limit,
                offset: dto.offset,
            },
        };
    }



    async updateProfile(userId: string, dto: UpdateProfileDto) {

        if (Object.keys(dto).length === 0) {
            throw new BadRequestException(
                'At least one profile field must be provided',
            );
        }

        const currentUser = await this.prisma.db.orm.public.User
            .where({ id: userId })
            .first();

        if (!currentUser) {
            throw new NotFoundException('User not found');
        }


        if (
            dto.username &&
            dto.username !== currentUser.username
        ) {
            const existingUsername =
                await this.prisma.db.orm.public.User
                    .where({ username: dto.username })
                    .first();

            if (existingUsername) {
                throw new ConflictException(
                    'Username is already taken',
                );
            }
        }

        const updateData: {
            username?: string;
            displayName?: string;
            bio?: string | null;
            avatarUrl?: string | null;
        } = {};

        if (dto.username !== undefined) {
            updateData.username = dto.username;
        }

        if (dto.displayName !== undefined) {
            updateData.displayName = dto.displayName;
        }

        if (dto.bio !== undefined) {
            updateData.bio = dto.bio || null;
        }

        if (dto.avatarUrl !== undefined) {
            updateData.avatarUrl = dto.avatarUrl;
        }

        try {
            await this.prisma.db.orm.public.User
                .where({ id: userId })
                .update(updateData);
        } catch (error: unknown) {

            if (
                error instanceof Error &&
                (error as Error & { sqlState?: string }).sqlState === '23505'
            ) {
                throw new ConflictException(
                    'Username is already taken',
                );
            }

            throw error;
        }

        const updatedUser = await this.prisma.db.orm.public.User
            .where({ id: userId })
            .first();

        if (!updatedUser) {
            throw new NotFoundException('User not found');
        }

        return {
            message: 'Profile updated successfully',
            data: {
                id: updatedUser.id,
                email: updatedUser.email,
                username: updatedUser.username,
                displayName: updatedUser.displayName,
                avatarUrl: updatedUser.avatarUrl,
                bio: updatedUser.bio,
                emailVerifiedAt: updatedUser.emailVerifiedAt,
                createdAt: updatedUser.createdAt,
            },
        };
    }

}
