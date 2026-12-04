
import type { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
