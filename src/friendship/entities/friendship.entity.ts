export type FriendshipStatus = 'pending' | 'accepted' | 'rejected';

export interface FriendshipUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FriendshipEntity {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface FriendshipResponse {
  id: string;
  status: FriendshipStatus;
  createdAt: Date;
  updatedAt: Date;
  requester: FriendshipUser | null;
  addressee: FriendshipUser | null;
}
