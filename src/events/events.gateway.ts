import {
    Injectable,
    Logger,
    HttpException,
} from '@nestjs/common';

import {
    ConnectedSocket,
    MessageBody,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnGatewayInit,
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
    WsException,
} from '@nestjs/websockets';
import { isUUID } from 'class-validator';
import type { Server, Socket } from 'socket.io';

import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import type { AuthenticatedSocket } from './interfaces/authenticated-socket.interface.js';
import { SessionSocketRegistry } from '../auth/services/session-socket-registry.service.js';
import { MessageService } from '../message/message.service.js';
import { CreateChannelMessageEventDto } from '../message/dto/create-channel-message-event.dto.js';
import { UpdateChannelMessageEventDto } from '../message/dto/update-channel-message-event.dto.js';
import { DeleteChannelMessageEventDto } from '../message/dto/delete-channel-message-event.dto.js';
import { MessageReactionEventDto } from '../message/dto/message-reaction-event.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

const frontendOrigin = process.env.APP_BASE_URL
    ? new URL(process.env.APP_BASE_URL).origin
    : false;

@WebSocketGateway({
    namespace: '/events',
    cors: {
        origin: frontendOrigin,
        credentials: true,
    },
})
@Injectable()
export class EventsGateway
    implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect {
    private readonly logger = new Logger(EventsGateway.name);
    private readonly userSockets = new Map<string, Set<string>>();

    @WebSocketServer()
    server!: Server;

    constructor(
        private readonly jwtStrategy: JwtStrategy,
        private readonly sessionSocketRegistry: SessionSocketRegistry,
        private readonly messageService: MessageService,
        private readonly prisma: PrismaService,
    ) { }


    private validateChannelId(channelId: unknown): asserts channelId is string {
        if (typeof channelId !== 'string' || !isUUID(channelId)) {
            throw new WsException('Invalid channel ID');
        }
    }


    private handleChannelAccessError(error: unknown): never {
        if (error instanceof HttpException) {
            throw new WsException(error.message);
        }

        this.logger.error('Channel access validation failed', error);

        throw new WsException('Unable to access channel');
    }

    /**
     * Memasukkan socket ke room channel setelah otorisasi.
     */
    @SubscribeMessage('channel:join')
    async handleChannelJoin(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: {
            communityId: string;
            channelId: string;
        },
    ) {
        const socket = client as AuthenticatedSocket;

        try {
            if (
                !payload ||
                typeof payload !== 'object' ||
                Array.isArray(payload)
            ) {
                throw new WsException('Invalid payload');
            }

            if (!isUUID(payload.communityId)) {
                throw new WsException('Invalid community ID');
            }

            this.validateChannelId(payload.channelId);


            await this.messageService.assertChannelAccess(
                payload.communityId,
                payload.channelId,
                socket.data.userId,
            );

            const room = `channel:${payload.channelId}`;

            await client.join(room);

            this.logger.debug(
                `Socket ${client.id} joined ${room}`,
            );

            return {
                event: 'channel:joined',
                data: {
                    channelId: payload.channelId,
                    joined: true,
                },
            };
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }

            return this.handleChannelAccessError(error);
        }
    }

    /**
     * Mengeluarkan socket dari room channel.
     */
    @SubscribeMessage('channel:leave')
    async handleChannelLeave(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: {
            channelId: string;
        },
    ) {
        if (
            !payload ||
            typeof payload !== 'object' ||
            Array.isArray(payload)
        ) {
            throw new WsException('Invalid payload');
        }

        this.validateChannelId(payload.channelId);

        const room = `channel:${payload.channelId}`;


        if (client.rooms.has(room)) {
            await client.leave(room);
        }

        this.logger.debug(
            `Socket ${client.id} left ${room}`,
        );

        return {
            event: 'channel:left',
            data: {
                channelId: payload.channelId,
                left: true,
            },
        };
    }


    @SubscribeMessage('message:create')
    async handleMessageCreate(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: CreateChannelMessageEventDto,
    ) {
        const socket = client as AuthenticatedSocket;

        try {
            const room = `channel:${payload.channelId}`;


            if (!client.rooms.has(room)) {
                throw new WsException(
                    'You must join the channel before sending messages',
                );
            }


            const result = await this.messageService.create(
                payload.communityId,
                payload.channelId,
                socket.data.userId,
                {
                    content: payload.content,
                    replyToId: payload.replyToId,
                },
            );


            this.server.to(room).emit(
                'message:created',
                result.data,
            );

            this.logger.debug(
                `Message created in ${room} by ${socket.data.userId}`,
            );

            return {
                event: 'message:created',
                data: result.data,
            };
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }

            return this.handleChannelAccessError(error);
        }
    }

    @SubscribeMessage('message:update')
    async handleMessageUpdate(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: UpdateChannelMessageEventDto,
    ) {
        const socket = client as AuthenticatedSocket;

        try {
            if (!payload || typeof payload !== 'object') {
                throw new WsException('Invalid payload');
            }

            if (
                !isUUID(payload.communityId) ||
                !isUUID(payload.channelId) ||
                !isUUID(payload.messageId) ||
                typeof payload.content !== 'string' ||
                !payload.content.trim() ||
                payload.content.length > 4000
            ) {
                throw new WsException('Invalid message update payload');
            }

            const room = `channel:${payload.channelId}`;

            if (!client.rooms.has(room)) {
                throw new WsException(
                    'You must join the channel before updating messages',
                );
            }

            const result = await this.messageService.update(
                payload.communityId,
                payload.channelId,
                payload.messageId,
                socket.data.userId,
                {
                    content: payload.content,
                },
            );

            this.server.to(room).emit(
                'message:updated',
                result.data,
            );

            return {
                event: 'message:updated',
                data: result.data,
            };
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }

            return this.handleChannelAccessError(error);
        }
    }



    @SubscribeMessage('message:delete')
    async handleMessageDelete(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: DeleteChannelMessageEventDto,
    ) {
        const socket = client as AuthenticatedSocket;

        try {
            if (
                !payload ||
                typeof payload !== 'object' ||
                !isUUID(payload.communityId) ||
                !isUUID(payload.channelId) ||
                !isUUID(payload.messageId)
            ) {
                throw new WsException('Invalid message delete payload');
            }

            const room = `channel:${payload.channelId}`;

            if (!client.rooms.has(room)) {
                throw new WsException(
                    'You must join the channel before deleting messages',
                );
            }

            await this.messageService.remove(
                payload.communityId,
                payload.channelId,
                payload.messageId,
                socket.data.userId,
            );

            const deletedMessage = {
                messageId: payload.messageId,
                channelId: payload.channelId,
            };

            this.server.to(room).emit(
                'message:deleted',
                deletedMessage,
            );

            return {
                event: 'message:deleted',
                data: deletedMessage,
            };
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }

            return this.handleChannelAccessError(error);
        }
    }



    @SubscribeMessage('reaction:add')
    async handleReactionAdd(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: MessageReactionEventDto,
    ) {
        const socket = client as AuthenticatedSocket;

        try {
            if (
                !payload ||
                typeof payload !== 'object' ||
                !isUUID(payload.communityId) ||
                !isUUID(payload.channelId) ||
                !isUUID(payload.messageId) ||
                typeof payload.emoji !== 'string' ||
                !payload.emoji.trim() ||
                payload.emoji.length > 32
            ) {
                throw new WsException('Invalid reaction payload');
            }

            const room = `channel:${payload.channelId}`;

            if (!client.rooms.has(room)) {
                throw new WsException(
                    'You must join the channel before reacting to messages',
                );
            }

            const result = await this.messageService.addReaction(
                payload.communityId,
                payload.channelId,
                payload.messageId,
                socket.data.userId,
                {
                    emoji: payload.emoji,
                },
            );

            this.server.to(room).emit(
                'reaction:added',
                result.data,
            );

            this.logger.debug(
                `Reaction added to message ${payload.messageId} by ${socket.data.userId}`,
            );

            return {
                event: 'reaction:added',
                data: result.data,
            };
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }

            return this.handleChannelAccessError(error);
        }
    }


    @SubscribeMessage('reaction:remove')
    async handleReactionRemove(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: MessageReactionEventDto,
    ) {
        const socket = client as AuthenticatedSocket;

        try {
            if (
                !payload ||
                typeof payload !== 'object' ||
                !isUUID(payload.communityId) ||
                !isUUID(payload.channelId) ||
                !isUUID(payload.messageId) ||
                typeof payload.emoji !== 'string' ||
                !payload.emoji.trim() ||
                payload.emoji.length > 32
            ) {
                throw new WsException('Invalid reaction payload');
            }

            const room = `channel:${payload.channelId}`;

            if (!client.rooms.has(room)) {
                throw new WsException(
                    'You must join the channel before removing reactions',
                );
            }

            await this.messageService.removeReaction(
                payload.communityId,
                payload.channelId,
                payload.messageId,
                socket.data.userId,
                {
                    emoji: payload.emoji,
                },
            );

            const removedReaction = {
                messageId: payload.messageId,
                channelId: payload.channelId,
                userId: socket.data.userId,
                emoji: payload.emoji,
            };

            this.server.to(room).emit(
                'reaction:removed',
                removedReaction,
            );

            this.logger.debug(
                `Reaction removed from message ${payload.messageId} by ${socket.data.userId}`,
            );

            return {
                event: 'reaction:removed',
                data: removedReaction,
            };
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }

            return this.handleChannelAccessError(error);
        }
    }

    afterInit(server: Server): void {
        server.use((socket: Socket, next) => {
            void this.authenticateSocket(socket)
                .then(() => next())
                .catch(() => {
                    next(new Error('Unauthorized'));
                });
        });

        this.logger.log('Socket.IO gateway initialized');
    }


    private async authenticateSocket(socket: Socket): Promise<void> {
        const token = socket.handshake.auth?.token;

        if (typeof token !== 'string' || !token.trim()) {
            throw new Error('Missing authentication token');
        }

        const context =
            await this.jwtStrategy.validateAccessTokenContext(
                token.trim(),
            );

        const authenticatedSocket = socket as AuthenticatedSocket;

        authenticatedSocket.data.user = context.user;
        authenticatedSocket.data.userId = context.user.id;
        authenticatedSocket.data.sessionId = context.sessionId;
        authenticatedSocket.data.tokenExpiresAt = context.expiresAt;
    }

    private async findAcceptedFriendIds(userId: string): Promise<string[]> {
        const [sent, received] = await Promise.all([
            this.prisma.db.orm.public.Friendship
                .where({
                    requesterId: userId,
                    status: 'accepted',
                })
                .all(),

            this.prisma.db.orm.public.Friendship
                .where({
                    addresseeId: userId,
                    status: 'accepted',
                })
                .all(),
        ]);

        return [
            ...sent.map((friendship) => friendship.addresseeId),
            ...received.map((friendship) => friendship.requesterId),
        ];
    }


    private async broadcastPresence(
        userId: string,
        event: 'presence:online' | 'presence:offline',
    ): Promise<void> {
        try {
            const friendIds = await this.findAcceptedFriendIds(userId);

            for (const friendId of friendIds) {
                this.server
                    .to(`user:${friendId}`)
                    .emit(event, { userId });
            }
        } catch (error) {
            this.logger.error(
                `Failed to broadcast presence for user ${userId}`,
                error instanceof Error ? error.stack : String(error),
            );
        }
    }

    @SubscribeMessage('presence:sync')
    async handlePresenceSync(
        @ConnectedSocket() client: Socket,
    ): Promise<void> {
        const socket = client as AuthenticatedSocket;

        const userId = socket.data.userId;

        this.logger.debug(
            `[Presence] Sync requested by ${userId}`,
        );

        const friendIds = await this.findAcceptedFriendIds(userId);

        const onlineUserIds = friendIds.filter((friendId) =>
            this.userSockets.has(friendId),
        );

        this.logger.debug(
            `[Presence] Friends: ${JSON.stringify(friendIds)}`,
        );

        this.logger.debug(
            `[Presence] Online friends: ${JSON.stringify(onlineUserIds)}`,
        );

        client.emit('presence:snapshot', {
            userIds: onlineUserIds,
        });
    }

    async handleConnection(client: Socket): Promise<void> {
        const socket = client as AuthenticatedSocket;

        const remainingTime =
            socket.data.tokenExpiresAt * 1000 - Date.now();

        if (remainingTime <= 0) {
            socket.disconnect(true);
            return;
        }

        this.sessionSocketRegistry.register(
            socket.data.sessionId,
            socket,
        );

        await socket.join(`user:${socket.data.userId}`);

        socket.data.tokenExpiryTimer = setTimeout(() => {
            socket.disconnect(true);
        }, remainingTime);

        if (!socket.connected) {
            return;
        }

        const userId = socket.data.userId;
        let sockets = this.userSockets.get(userId);

        const wasOffline = !sockets || sockets.size === 0;

        if (!sockets) {
            sockets = new Set<string>();
            this.userSockets.set(userId, sockets);
        }

        sockets.add(socket.id);
        
        this.logger.debug(
            `[Presence] User ${userId} connected. Active sockets: ${sockets.size}`,
        );

        if (wasOffline) {
            void this.broadcastPresence(userId, 'presence:online');
        }

        this.logger.debug(
            `Socket connected: ${socket.id}, user: ${userId}`,
        );
    }
    handleDisconnect(client: Socket): void {
        const socket = client as AuthenticatedSocket;

        if (socket.data.tokenExpiryTimer) {
            clearTimeout(socket.data.tokenExpiryTimer);
            socket.data.tokenExpiryTimer = undefined;
        }

        if (socket.data.sessionId) {
            this.sessionSocketRegistry.unregister(
                socket.data.sessionId,
                socket.id,
            );
        }


        const userId = socket.data.userId;
        const sockets = userId
            ? this.userSockets.get(userId)
            : undefined;

        if (sockets) {
            sockets.delete(socket.id);

            if (sockets.size === 0) {
                this.userSockets.delete(userId);

                void this.broadcastPresence(userId, 'presence:offline');
            }
        }

        this.logger.debug(`Socket disconnected: ${socket.id}`);
    }


    private async assertDirectConversationAccess(
        conversationId: string,
        userId: string,
    ) {
        const conversation = await this.prisma.db.orm.public.DirectConversation
            .where({ id: conversationId })
            .first();

        if (!conversation) {
            throw new WsException('Conversation not found');
        }

        if (
            conversation.userOneId !== userId &&
            conversation.userTwoId !== userId
        ) {
            throw new WsException('You are not a participant');
        }

        const participantId =
            conversation.userOneId === userId
                ? conversation.userTwoId
                : conversation.userOneId;

        const [currentUser, participant, firstBlocksSecond, secondBlocksFirst] =
            await Promise.all([
                this.prisma.db.orm.public.User
                    .where({ id: userId })
                    .first(),

                this.prisma.db.orm.public.User
                    .where({ id: participantId })
                    .first(),

                this.prisma.db.orm.public.UserBlock
                    .where({
                        blockerId: userId,
                        blockedId: participantId,
                    })
                    .first(),

                this.prisma.db.orm.public.UserBlock
                    .where({
                        blockerId: participantId,
                        blockedId: userId,
                    })
                    .first(),
            ]);

        if (
            !currentUser ||
            !participant ||
            currentUser.disabledAt !== null ||
            participant.disabledAt !== null
        ) {
            throw new WsException('Conversation is unavailable');
        }

        if (firstBlocksSecond || secondBlocksFirst) {
            throw new WsException('Conversation is unavailable');
        }
    }

    @SubscribeMessage('direct:join')
    async handleDirectJoin(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { conversationId: string },
    ) {
        const socket = client as AuthenticatedSocket;

        if (
            !payload ||
            typeof payload !== 'object' ||
            Array.isArray(payload) ||
            !isUUID(payload.conversationId)
        ) {
            throw new WsException('Invalid conversation ID');
        }

        await this.assertDirectConversationAccess(
            payload.conversationId,
            socket.data.userId,
        );

        const room = `direct:${payload.conversationId}`;

        await client.join(room);

        return {
            event: 'direct:joined',
            data: {
                conversationId: payload.conversationId,
                joined: true,
            },
        };
    }

    @SubscribeMessage('direct:leave')
    async handleDirectLeave(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { conversationId: string },
    ) {
        if (
            !payload ||
            typeof payload !== 'object' ||
            Array.isArray(payload) ||
            !isUUID(payload.conversationId)
        ) {
            throw new WsException('Invalid conversation ID');
        }

        const room = `direct:${payload.conversationId}`;

        if (client.rooms.has(room)) {
            await client.leave(room);
        }

        return {
            event: 'direct:left',
            data: {
                conversationId: payload.conversationId,
                left: true,
            },
        };
    }



    emitDirectMessageCreated(conversationId: string, message: unknown) {
        this.server
            .to(`direct:${conversationId}`)
            .emit('direct:message:created', message);
    }

    emitDirectMessageUpdated(conversationId: string, message: unknown) {
        this.server
            .to(`direct:${conversationId}`)
            .emit('direct:message:updated', message);
    }

    emitDirectMessageDeleted(
        conversationId: string,
        messageId: string,
    ) {
        this.server
            .to(`direct:${conversationId}`)
            .emit('direct:message:deleted', {
                conversationId,
                messageId,
            });
    }


    emitNotificationCreated(userId: string, notification: unknown) {
        this.server
            .to(`user:${userId}`)
            .emit('notification:new', notification);
    }



    emitNotificationRead(userId: string, payload: unknown) {
        this.server
            .to(`user:${userId}`)
            .emit('notification:read', payload);
    }

    emitNotificationsReadAll(userId: string, payload: unknown) {
        this.server
            .to(`user:${userId}`)
            .emit('notification:read-all', payload);
    }




}