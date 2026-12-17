import { Injectable, Logger } from '@nestjs/common';

import type { Socket } from 'socket.io';

@Injectable()
export class SessionSocketRegistry {
    private readonly logger = new Logger(SessionSocketRegistry.name);
    private readonly socketsBySession = new Map<string, Set<Socket>>();
    register(sessionId: string, socket: Socket): void {
        let sockets = this.socketsBySession.get(sessionId);

        if (!sockets) {
            sockets = new Set<Socket>();
            this.socketsBySession.set(sessionId, sockets);
        }

        sockets.add(socket);

        this.logger.debug(
            `Registered socket ${socket.id} for session ${sessionId}`,
        );
    }


    unregister(sessionId: string, socketId: string): void {
        const sockets = this.socketsBySession.get(sessionId);

        if (!sockets) {
            return;
        }

        for (const socket of sockets) {
            if (socket.id === socketId) {
                sockets.delete(socket);
                break;
            }
        }

        if (sockets.size === 0) {
            this.socketsBySession.delete(sessionId);
        }
    }


    disconnectSession(sessionId: string): void {
        const sockets = this.socketsBySession.get(sessionId);

        if (!sockets) {
            return;
        }

        this.socketsBySession.delete(sessionId);

        for (const socket of sockets) {
            socket.disconnect(true);
        }

        this.logger.log(
            `Disconnected ${sockets.size} socket(s) for session ${sessionId}`,
        );
    }


    disconnectSessions(sessionIds: string[]): void {
        for (const sessionId of new Set(sessionIds)) {
            this.disconnectSession(sessionId);
        }
    }
}
