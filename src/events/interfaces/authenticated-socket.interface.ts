import type { Socket } from 'socket.io';

import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-request.interface.js';

export interface AuthenticatedSocketData {
    user: AuthenticatedUser;
    userId: string;
    sessionId: string;
    tokenExpiresAt: number;
    tokenExpiryTimer?: NodeJS.Timeout;
}

export type AuthenticatedSocket = Socket & {
    data: AuthenticatedSocketData;
};