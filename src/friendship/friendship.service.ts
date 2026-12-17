
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import type {
    FriendshipEntity,
    FriendshipResponse,
    FriendshipUser,
} from './entities/friendship.entity.js';
import type { FindFriendshipsDto } from './dto/find-friendships.dto.js';
import { EventsGateway } from '../events/events.gateway.js';
import { NotificationService } from '../notification/notification.service.js';

@Injectable()
export class FriendshipService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly notificationService: NotificationService,
        private readonly eventsGateway: EventsGateway,
    ) { }

    private async lockUsers(tx: any, userIds: string[]) {
        const sortedIds = [...new Set(userIds)].sort();

        for (const id of sortedIds) {
            const user = await tx.orm.public.User
                .where({ id })
                .forUpdate()
                .first();

            if (!user) {
                throw new NotFoundException('User not found');
            }
        }
    }

    private async findUser(userId: string) {
        const user = await this.prisma.db.orm.public.User
            .where({ id: userId })
            .first();

        if (!user) {
            throw new NotFoundException('User not found');
        }

        return user;
    }

    private async findFriendshipUsers(
        friendship: FriendshipEntity,
    ): Promise<FriendshipResponse> {
        const [requester, addressee] = await Promise.all([
            this.prisma.db.orm.public.User
                .where({ id: friendship.requesterId })
                .first(),
            this.prisma.db.orm.public.User
                .where({ id: friendship.addresseeId })
                .first(),
        ]);

        const toPublicUser = (user: any): FriendshipUser | null =>
            user
                ? {
                    id: user.id,
                    username: user.username,
                    displayName: user.displayName,
                    avatarUrl: user.avatarUrl,
                }
                : null;

        return {
            id: friendship.id,
            status: friendship.status,
            createdAt: friendship.createdAt,
            updatedAt: friendship.updatedAt,
            requester: toPublicUser(requester),
            addressee: toPublicUser(addressee),
        };
    }

    private async assertNotBlocked(
        tx: any,
        firstUserId: string,
        secondUserId: string,
    ) {
        const [firstBlocksSecond, secondBlocksFirst] = await Promise.all([
            tx.orm.public.UserBlock
                .where({
                    blockerId: firstUserId,
                    blockedId: secondUserId,
                })
                .first(),
            tx.orm.public.UserBlock
                .where({
                    blockerId: secondUserId,
                    blockedId: firstUserId,
                })
                .first(),
        ]);

        if (firstBlocksSecond || secondBlocksFirst) {
            throw new ForbiddenException(
                'Friendship is unavailable because one user has blocked the other',
            );
        }
    }


    async sendRequest(requesterId: string, addresseeId: string) {
        if (requesterId === addresseeId) {
            throw new BadRequestException(
                'You cannot send a friend request to yourself',
            );
        }

        const result = await this.prisma.db.transaction(async (tx) => {
            await this.lockUsers(tx, [requesterId, addresseeId]);
            await this.assertNotBlocked(tx, requesterId, addresseeId);

            const [forward, reverse, settings] = await Promise.all([
                tx.orm.public.Friendship
                    .where({ requesterId, addresseeId })
                    .first(),

                tx.orm.public.Friendship
                    .where({
                        requesterId: addresseeId,
                        addresseeId: requesterId,
                    })
                    .first(),

                tx.orm.public.UserSettings
                    .where({ userId: addresseeId })
                    .first(),
            ]);

            if (forward?.status === 'accepted' || reverse?.status === 'accepted') {
                throw new ConflictException('You are already friends');
            }

            if (forward?.status === 'pending') {
                throw new ConflictException('Friend request already sent');
            }

            if (settings?.allowFriendRequest === false) {
                throw new ForbiddenException(
                    'This user does not accept friend requests',
                );
            }

            if (reverse?.status === 'pending') {
                const accepted = await tx.orm.public.Friendship
                    .where({ id: reverse.id })
                    .update({ status: 'accepted' });

                const notification =
                    await this.notificationService.createInTransaction(tx, {
                        recipientId: reverse.requesterId,
                        actorId: requesterId,
                        type: 'friend_accepted',
                        title: 'Friend Request Accepted',
                        body: 'Your friend request has been accepted.',
                        data: {
                            friendshipId: reverse.id,
                        },
                    });

                return {
                    response: {
                        message: 'Friend request accepted automatically',
                        data: accepted,
                    },
                    notification,
                };
            }

            if (forward?.status === 'rejected') {
                const updated = await tx.orm.public.Friendship
                    .where({ id: forward.id })
                    .update({ status: 'pending' });

                const notification =
                    await this.notificationService.createInTransaction(tx, {
                        recipientId: addresseeId,
                        actorId: requesterId,
                        type: 'friend_request',
                        title: 'New Friend Request',
                        body: 'You received a new friend request.',
                        data: {
                            friendshipId: forward.id,
                        },
                    });

                return {
                    response: {
                        message: 'Friend request sent successfully',
                        data: updated,
                    },
                    notification,
                };
            }

            if (reverse?.status === 'rejected') {
                await tx.orm.public.Friendship
                    .where({ id: reverse.id })
                    .deleteAll();
            }

            const friendship = await tx.orm.public.Friendship.create({
                requesterId,
                addresseeId,
                status: 'pending',
            });

            const notification =
                await this.notificationService.createInTransaction(tx, {
                    recipientId: addresseeId,
                    actorId: requesterId,
                    type: 'friend_request',
                    title: 'New Friend Request',
                    body: 'You received a new friend request.',
                    data: {
                        friendshipId: friendship.id,
                    },
                });

            return {
                response: {
                    message: 'Friend request sent successfully',
                    data: friendship,
                },
                notification,
            };
        });

        if (result.notification) {
            this.eventsGateway.emitNotificationCreated(
                result.notification.recipientId,
                result.notification,
            );
        }

        return result.response;
    }


    async findIncoming(userId: string, dto: FindFriendshipsDto) {
        const requests = await this.prisma.db.orm.public.Friendship
            .where({
                addresseeId: userId,
                status: 'pending',
            })
            .orderBy((item) => item.createdAt.desc())
            .offset(dto.offset)
            .limit(dto.limit)
            .all();

        return Promise.all(
            requests.map((item: FriendshipEntity) =>
                this.findFriendshipUsers(item),
            ),
        );
    }

    async findOutgoing(userId: string, dto: FindFriendshipsDto) {
        const requests = await this.prisma.db.orm.public.Friendship
            .where({
                requesterId: userId,
                status: 'pending',
            })
            .orderBy((item) => item.createdAt.desc())
            .offset(dto.offset)
            .limit(dto.limit)
            .all();

        return Promise.all(
            requests.map((item: FriendshipEntity) =>
                this.findFriendshipUsers(item),
            ),
        );
    }

    async findFriends(userId: string, dto: FindFriendshipsDto) {
        const [sent, received] = await Promise.all([
            this.prisma.db.orm.public.Friendship
                .where({ requesterId: userId, status: 'accepted' })
                .orderBy((item) => item.createdAt.desc())
                .all(),
            this.prisma.db.orm.public.Friendship
                .where({ addresseeId: userId, status: 'accepted' })
                .orderBy((item) => item.createdAt.desc())
                .all(),
        ]);

        const friendships = [...sent, ...received]
            .sort(
                (a: FriendshipEntity, b: FriendshipEntity) =>
                    new Date(b.createdAt).getTime() -
                    new Date(a.createdAt).getTime(),
            )
            .slice(dto.offset, dto.offset + dto.limit);

        return Promise.all(
            friendships.map((item: FriendshipEntity) =>
                this.findFriendshipUsers(item),
            ),
        );
    }



    async respondToRequest(
        friendshipId: string,
        userId: string,
        action: 'accept' | 'reject',
    ) {
        const result = await this.prisma.db.transaction(async (tx) => {
            const initial = await tx.orm.public.Friendship
                .where({ id: friendshipId })
                .first();

            if (!initial) {
                throw new NotFoundException('Friend request not found');
            }

            await this.lockUsers(tx, [
                initial.requesterId,
                initial.addresseeId,
            ]);

            const friendship = await tx.orm.public.Friendship
                .where({ id: friendshipId })
                .forUpdate()
                .first();

            if (!friendship) {
                throw new NotFoundException('Friend request not found');
            }

            if (friendship.addresseeId !== userId) {
                throw new ForbiddenException(
                    'Only the recipient can respond to this request',
                );
            }

            if (friendship.status !== 'pending') {
                throw new ConflictException(
                    'This friend request is no longer pending',
                );
            }

            if (action === 'accept') {
                await this.assertNotBlocked(
                    tx,
                    friendship.requesterId,
                    friendship.addresseeId,
                );
            }

            const updated = await tx.orm.public.Friendship
                .where({ id: friendshipId })
                .update({
                    status: action === 'accept' ? 'accepted' : 'rejected',
                });

            // Only accepted requests generate notifications.
            const notification = action === 'accept'
                ? await this.notificationService.createInTransaction(tx, {
                    recipientId: friendship.requesterId,
                    actorId: userId,
                    type: 'friend_accepted',
                    title: 'Friend Request Accepted',
                    body: 'Your friend request has been accepted.',
                    data: {
                        friendshipId,
                    },
                })
                : null;

            return {
                response: {
                    message: action === 'accept'
                        ? 'Friend request accepted successfully'
                        : 'Friend request rejected successfully',
                    data: updated,
                },
                notification,
            };
        });

        // Notify the requester after the transaction succeeds.
        if (result.notification) {
            this.eventsGateway.emitNotificationCreated(
                result.notification.recipientId,
                result.notification,
            );
        }

        return result.response;
    }



    async removeFriendship(friendshipId: string, userId: string) {
        return this.prisma.db.transaction(async (tx) => {
            const friendship = await tx.orm.public.Friendship
                .where({ id: friendshipId })
                .forUpdate()
                .first();

            if (!friendship) {
                throw new NotFoundException('Friendship not found');
            }

            const isRequester = friendship.requesterId === userId;
            const isAddressee = friendship.addresseeId === userId;

            if (!isRequester && !isAddressee) {
                throw new ForbiddenException(
                    'You are not part of this friendship',
                );
            }

            if (friendship.status === 'pending' && !isRequester) {
                throw new ForbiddenException(
                    'Only the requester can cancel a pending request',
                );
            }

            await tx.orm.public.Friendship
                .where({ id: friendshipId })
                .deleteAll();

            return {
                message:
                    friendship.status === 'pending'
                        ? 'Friend request cancelled successfully'
                        : 'Friendship removed successfully',
            };
        });
    }

    async blockUser(blockerId: string, blockedId: string) {
        if (blockerId === blockedId) {
            throw new BadRequestException('You cannot block yourself');
        }

        return this.prisma.db.transaction(async (tx) => {
            await this.lockUsers(tx, [blockerId, blockedId]);

            const existingBlock = await tx.orm.public.UserBlock
                .where({ blockerId, blockedId })
                .first();

            if (existingBlock) {
                throw new ConflictException('User is already blocked');
            }

            await tx.orm.public.UserBlock.create({
                blockerId,
                blockedId,
            });


            await tx.orm.public.Friendship
                .where({ requesterId: blockerId, addresseeId: blockedId })
                .deleteAll();

            await tx.orm.public.Friendship
                .where({ requesterId: blockedId, addresseeId: blockerId })
                .deleteAll();

            return {
                message: 'User blocked successfully',
            };
        });
    }

    async findBlockedUsers(userId: string) {
        const blocks = await this.prisma.db.orm.public.UserBlock
            .where({ blockerId: userId })
            .orderBy((item) => item.createdAt.desc())
            .all();

        return Promise.all(
            blocks.map(async (block: any) => {
                const user = await this.prisma.db.orm.public.User
                    .where({ id: block.blockedId })
                    .first();

                return {
                    id: block.id,
                    createdAt: block.createdAt,
                    user: user
                        ? {
                            id: user.id,
                            username: user.username,
                            displayName: user.displayName,
                            avatarUrl: user.avatarUrl,
                        }
                        : null,
                };
            }),
        );
    }

    async unblockUser(blockerId: string, blockedId: string) {
        const block = await this.prisma.db.orm.public.UserBlock
            .where({ blockerId, blockedId })
            .first();

        if (!block) {
            throw new NotFoundException('Block record not found');
        }

        await this.prisma.db.orm.public.UserBlock
            .where({ id: block.id })
            .deleteAll();

        return {
            message: 'User unblocked successfully',
        };
    }
}
