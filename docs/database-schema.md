# Dokumentasi Skema Database (Contract)

Dokumentasi ini menjelaskan **contract / schema database** pada proyek **disclike-platform** yang didefinisikan di `src/prisma/contract.prisma` menggunakan **Prisma ORM 8** dengan target **PostgreSQL** (namespace `public`).

Setiap model dipetakan ke tabel PostgreSQL melalui `@@map`, dan setiap tipe waktu menggunakan `temporal.CreatedAt` / `temporal.UpdatedAt` (tipe khusus Prisma 8).

---

## Daftar Isi

1. [Arsitektur Contract](#1-arsitektur-contract)
2. [Enum](#2-enum)
3. [Model & Tabel](#3-model--tabel)
   - [User](#user)
   - [AuthIdentity](#authidentity)
   - [RefreshSession](#refreshsession)
   - [EmailVerificationToken](#emailverificationtoken)
   - [UserSettings](#usersettings)
   - [UserPresence](#userpresence)
   - [Friendship](#friendship)
   - [UserBlock](#userblock)
   - [Community](#community)
   - [CommunityMember](#communitymember)
   - [Role](#role)
   - [Permission](#permission)
   - [RolePermission](#rolepermission)
   - [MemberRole](#memberrole)
   - [ChannelCategory](#channelcategory)
   - [Channel](#channel)
   - [ChannelRoleOverridePermission](#channelroleoverridepermission)
   - [ChannelRoleOverride](#channelroleoverride)
   - [Message](#message)
   - [MessageAttachment](#messageattachment)
   - [MessageReaction](#messagereaction)
   - [Invitation](#invitation)
   - [JoinRequest](#joinrequest)
   - [DirectConversation](#directconversation)
   - [DirectMessage](#directmessage)
   - [VoiceSession](#voicesession)
   - [Notification](#notification)
4. [Relasi Antar Model](#4-relasi-antar-model)
5. [Migrasi](#5-migrasi)
6. [Cara Mengubah Skema](#6-cara-mengubah-skema)

---

## 1. Arsitektur Contract

| Komponen | Path | Keterangan |
|---|---|---|
| Definisi contract | `src/prisma/contract.prisma` | Sumber kebenaran model, relasi, enum |
| Metadata (JSON) | `src/prisma/contract.json` | Artefak hasil kompilasi (machine-readable) |
| Tipe TypeScript | `src/prisma/contract.d.ts` | Deklarasi tipe untuk autocomplete |
| Inisialisasi client | `src/prisma/db.ts` | Runtime `@prisma/orm-postgres` |
| Service NestJS | `src/prisma/prisma.service.ts` | Wrapper + graceful shutdown |
| Konfigurasi CLI | `prisma.config.ts` | Engine & target database |

- **Target database:** `postgres`, namespace `public`.
- **Akses ORM:** `db.orm.public.<Model>` (contoh: `db.orm.public.User`).
- **Akses SQL Builder:** `db.sql.public.<table>`.
- **Konvensi tipe:** UUID (`Uuid`) untuk primary key dengan `@onCreate(uuid())`, timestamp via `temporal.CreatedAt` / `temporal.UpdatedAt`.

---

## 2. Enum

Semua enum disimpan sebagai `pg/text@1` di PostgreSQL.

| Enum | Nilai |
|---|---|
| `AccountProvider` | `google`, `github` |
| `FriendshipStatus` | `pending`, `accepted`, `rejected` |
| `CommunityVisibility` | `public`, `private` |
| `MemberStatus` | `active`, `left`, `banned` |
| `ChannelType` | `text`, `voice`, `announcement` |
| `MessageType` | `default`, `system` |
| `InvitationUsagePolicy` | `on_request`, `on_approval` |
| `JoinRequestStatus` | `pending`, `approved`, `rejected`, `cancelled` |
| `VoiceSessionStatus` | `active`, `ended` |
| `NotificationType` | `friend_request`, `friend_accepted`, `community_invitation`, `join_request`, `message`, `mention`, `system` |
| `PermissionEffect` | `allow`, `deny` |

---

## 3. Model & Tabel
### User

Tabel: `users`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `email` | `String` | unique |
| `username` | `String` | unique |
| `passwordHash` | `String?` | nullable |
| `displayName` | `String` | - |
| `avatarUrl` | `String?` | nullable |
| `bio` | `String?` | nullable |
| `emailVerifiedAt` | `DateTime?` | nullable |
| `disabledAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `identities` | `AuthIdentity[]` | `AuthIdentity` |
| `refreshSessions` | `RefreshSession[]` | `RefreshSession` |
| `verificationTokens` | `EmailVerificationToken[]` | `EmailVerificationToken` |
| `settings` | `UserSettings?` | `UserSettings` |
| `presence` | `UserPresence?` | `UserPresence` |
| `ownedCommunities` | `Community[]` | `Community` |
| `memberships` | `CommunityMember[]` | `CommunityMember` |
| `invitationsCreated` | `Invitation[]` | `Invitation` |
| `sentFriendships` | `Friendship[]` | `Friendship` |
| `receivedFriendships` | `Friendship[]` | `Friendship` |
| `blocksInitiated` | `UserBlock[]` | `UserBlock` |
| `blocksReceived` | `UserBlock[]` | `UserBlock` |
| `messages` | `Message[]` | `Message` |
| `reactions` | `MessageReaction[]` | `MessageReaction` |
| `directMessages` | `DirectMessage[]` | `DirectMessage` |
| `voiceSessions` | `VoiceSession[]` | `VoiceSession` |
| `notificationsReceived` | `Notification[]` | `Notification` |
| `notificationsSent` | `Notification[]` | `Notification` |
| `sentJoinRequests` | `JoinRequest[]` | `JoinRequest` |
| `reviewedJoinRequests` | `JoinRequest[]` | `JoinRequest` |
| `directConversationsAsUserOne` | `DirectConversation[]` | `DirectConversation` |
| `directConversationsAsUserTwo` | `DirectConversation[]` | `DirectConversation` |

### AuthIdentity

Tabel: `auth_identities`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `userId` | `Uuid` | - |
| `provider` | `AccountProvider` | - |
| `providerAccountId` | `String` | - |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `user` | `User` | `User` |

**Unique:** (provider, providerAccountId)

**Index:** (userId)

### RefreshSession

Tabel: `refresh_sessions`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `familyId` | `Uuid` | - |
| `userId` | `Uuid` | - |
| `tokenHash` | `String` | unique |
| `deviceId` | `String?` | nullable |
| `userAgent` | `String?` | nullable |
| `ipAddress` | `String?` | nullable |
| `expiresAt` | `DateTime` | - |
| `revokedAt` | `DateTime?` | nullable |
| `lastUsedAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `user` | `User` | `User` |

**Index:** (userId, expiresAt), (familyId)

### EmailVerificationToken

Tabel: `email_verification_tokens`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `userId` | `Uuid` | - |
| `tokenHash` | `String` | unique |
| `expiresAt` | `DateTime` | - |
| `usedAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `user` | `User` | `User` |

**Index:** (userId, expiresAt)

### UserSettings

Tabel: `user_settings`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `userId` | `Uuid` | unique |
| `language` | `String` | default: "id" |
| `timezone` | `String` | default: "Asia/Jakarta" |
| `allowFriendRequest` | `Boolean` | default: true |
| `showOnlineStatus` | `Boolean` | default: true |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `user` | `User` | `User` |

### UserPresence

Tabel: `user_presence`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `userId` | `Uuid` | unique |
| `status` | `String` | default: "offline" |
| `lastSeenAt` | `DateTime?` | nullable |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `user` | `User` | `User` |

### Friendship

Tabel: `friendships`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `requesterId` | `Uuid` | - |
| `addresseeId` | `Uuid` | - |
| `status` | `FriendshipStatus` | default: Pending |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `requester` | `User` | `User` |
| `addressee` | `User` | `User` |

**Unique:** (requesterId, addresseeId)

**Index:** (addresseeId, status), (requesterId, status)

### UserBlock

Tabel: `user_blocks`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `blockerId` | `Uuid` | - |
| `blockedId` | `Uuid` | - |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `blocker` | `User` | `User` |
| `blocked` | `User` | `User` |

**Unique:** (blockerId, blockedId)

### Community

Tabel: `communities`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `ownerId` | `Uuid` | - |
| `name` | `String` | - |
| `description` | `String?` | nullable |
| `iconUrl` | `String?` | nullable |
| `visibility` | `CommunityVisibility` | default: Private |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `owner` | `User` | `User` |
| `members` | `CommunityMember[]` | `CommunityMember` |
| `roles` | `Role[]` | `Role` |
| `categories` | `ChannelCategory[]` | `ChannelCategory` |
| `channels` | `Channel[]` | `Channel` |
| `invitations` | `Invitation[]` | `Invitation` |
| `joinRequests` | `JoinRequest[]` | `JoinRequest` |

**Index:** (ownerId)

### CommunityMember

Tabel: `community_members`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `communityId` | `Uuid` | - |
| `userId` | `Uuid` | - |
| `nickname` | `String?` | nullable |
| `status` | `MemberStatus` | default: Active |
| `joinedAt` | `DateTime` | default: now() |
| `leftAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `community` | `Community` | `Community` |
| `user` | `User` | `User` |
| `roles` | `MemberRole[]` | `MemberRole` |
| `voiceSessions` | `VoiceSession[]` | `VoiceSession` |

**Unique:** (communityId, userId)

**Index:** (userId, status)

### Role

Tabel: `roles`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `communityId` | `Uuid` | - |
| `name` | `String` | - |
| `color` | `String?` | nullable |
| `position` | `Int` | default: 0 |
| `isDefault` | `Boolean` | default: false |
| `isManaged` | `Boolean` | default: false |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `community` | `Community` | `Community` |
| `permissions` | `RolePermission[]` | `RolePermission` |
| `memberAssignments` | `MemberRole[]` | `MemberRole` |
| `channelOverrides` | `ChannelRoleOverride[]` | `ChannelRoleOverride` |

**Unique:** (communityId, name)

**Index:** (communityId, position)

### Permission

Tabel: `permissions`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `code` | `String` | unique |
| `description` | `String?` | nullable |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `roles` | `RolePermission[]` | `RolePermission` |
| `channelOverrides` | `ChannelRoleOverridePermission[]` | `ChannelRoleOverridePermission` |

### RolePermission

Tabel: `role_permissions`

| Field | Tipe | Keterangan |
|---|---|---|
| `roleId` | `Uuid` | - |
| `permissionId` | `Uuid` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `role` | `Role` | `Role` |
| `permission` | `Permission` | `Permission` |

**Primary key gabungan:** (roleId, permissionId)

### MemberRole

Tabel: `member_roles`

| Field | Tipe | Keterangan |
|---|---|---|
| `memberId` | `Uuid` | - |
| `roleId` | `Uuid` | - |
| `assignedAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `member` | `CommunityMember` | `CommunityMember` |
| `role` | `Role` | `Role` |

**Primary key gabungan:** (memberId, roleId)

### ChannelCategory

Tabel: `channel_categories`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `communityId` | `Uuid` | - |
| `name` | `String` | - |
| `position` | `Int` | default: 0 |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `community` | `Community` | `Community` |
| `channels` | `Channel[]` | `Channel` |

**Index:** (communityId, position)

### Channel

Tabel: `channels`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `communityId` | `Uuid` | - |
| `categoryId` | `Uuid?` | nullable |
| `name` | `String` | - |
| `description` | `String?` | nullable |
| `type` | `ChannelType` | default: Text |
| `position` | `Int` | default: 0 |
| `isPrivate` | `Boolean` | default: false |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `community` | `Community` | `Community` |
| `category` | `ChannelCategory?` | `ChannelCategory` |
| `messages` | `Message[]` | `Message` |
| `roleOverrides` | `ChannelRoleOverride[]` | `ChannelRoleOverride` |
| `voiceSessions` | `VoiceSession[]` | `VoiceSession` |

**Index:** (communityId, position), (categoryId)

### ChannelRoleOverridePermission

Tabel: `channel_role_override_permissions`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `overrideId` | `Uuid` | - |
| `permissionId` | `Uuid` | - |
| `effect` | `PermissionEffect` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `override` | `ChannelRoleOverride` | `ChannelRoleOverride` |
| `permission` | `Permission` | `Permission` |

**Unique:** (overrideId, permissionId)

**Index:** (permissionId)

### ChannelRoleOverride

Tabel: `channel_role_overrides`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `channelId` | `Uuid` | - |
| `roleId` | `Uuid` | - |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `channel` | `Channel` | `Channel` |
| `role` | `Role` | `Role` |
| `permissions` | `ChannelRoleOverridePermission[]` | `ChannelRoleOverridePermission` |

**Unique:** (channelId, roleId)

### Message

Tabel: `messages`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `channelId` | `Uuid` | - |
| `authorId` | `Uuid` | - |
| `replyToId` | `Uuid?` | nullable |
| `content` | `String?` | nullable |
| `type` | `MessageType` | default: Default |
| `editedAt` | `DateTime?` | nullable |
| `deletedAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `channel` | `Channel` | `Channel` |
| `author` | `User` | `User` |
| `replyTo` | `Message?` | `Message` |
| `replies` | `Message[]` | `Message` |
| `attachments` | `MessageAttachment[]` | `MessageAttachment` |
| `reactions` | `MessageReaction[]` | `MessageReaction` |
| `notifications` | `Notification[]` | `Notification` |

**Index:** (channelId, createdAt), (authorId, createdAt), (replyToId)

### MessageAttachment

Tabel: `message_attachments`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `messageId` | `Uuid` | - |
| `fileName` | `String` | - |
| `fileUrl` | `String` | - |
| `mimeType` | `String?` | nullable |
| `fileSize` | `BigInt?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `message` | `Message` | `Message` |

**Index:** (messageId)

### MessageReaction

Tabel: `message_reactions`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `messageId` | `Uuid` | - |
| `userId` | `Uuid` | - |
| `emoji` | `String` | - |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `message` | `Message` | `Message` |
| `user` | `User` | `User` |

**Unique:** (messageId, userId, emoji)

### Invitation

Tabel: `invitations`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `communityId` | `Uuid` | - |
| `code` | `String` | unique |
| `createdById` | `Uuid` | - |
| `maxUses` | `Int?` | nullable |
| `useCount` | `Int` | default: 0 |
| `expiresAt` | `DateTime?` | nullable |
| `requiresApproval` | `Boolean` | default: false |
| `usagePolicy` | `InvitationUsagePolicy` | default: OnApproval |
| `revokedAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `creator` | `User` | `User` |
| `joinRequests` | `JoinRequest[]` | `JoinRequest` |
| `community` | `Community` | `Community` |

**Index:** (communityId, expiresAt)

### JoinRequest

Tabel: `join_requests`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `communityId` | `Uuid` | - |
| `userId` | `Uuid` | - |
| `invitationId` | `Uuid?` | nullable |
| `status` | `JoinRequestStatus` | default: Pending |
| `message` | `String?` | nullable |
| `reviewedById` | `Uuid?` | nullable |
| `reviewedAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `community` | `Community` | `Community` |
| `user` | `User` | `User` |
| `reviewer` | `User?` | `User` |
| `invitation` | `Invitation?` | `Invitation` |

**Index:** (communityId, status), (userId, status)

### DirectConversation

Tabel: `direct_conversations`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `userOneId` | `Uuid` | - |
| `userTwoId` | `Uuid` | - |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `userOne` | `User` | `User` |
| `userTwo` | `User` | `User` |
| `messages` | `DirectMessage[]` | `DirectMessage` |

**Unique:** (userOneId, userTwoId)

### DirectMessage

Tabel: `direct_messages`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `conversationId` | `Uuid` | - |
| `authorId` | `Uuid` | - |
| `content` | `String?` | nullable |
| `editedAt` | `DateTime?` | nullable |
| `deletedAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |
| `updatedAt` | `temporal.UpdatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `conversation` | `DirectConversation` | `DirectConversation` |
| `author` | `User` | `User` |

**Index:** (conversationId, createdAt)

### VoiceSession

Tabel: `voice_sessions`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `channelId` | `Uuid` | - |
| `memberId` | `Uuid` | - |
| `userId` | `Uuid` | - |
| `status` | `VoiceSessionStatus` | default: Active |
| `joinedAt` | `DateTime` | default: now() |
| `leftAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `channel` | `Channel` | `Channel` |
| `member` | `CommunityMember` | `CommunityMember` |
| `user` | `User` | `User` |

**Index:** (channelId, status), (userId, status)

### Notification

Tabel: `notifications`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | `Uuid` | primary key, uuid |
| `recipientId` | `Uuid` | - |
| `actorId` | `Uuid?` | nullable |
| `messageId` | `Uuid?` | nullable |
| `type` | `NotificationType` | - |
| `title` | `String` | - |
| `body` | `String?` | nullable |
| `data` | `Json?` | nullable |
| `readAt` | `DateTime?` | nullable |
| `createdAt` | `temporal.CreatedAt` | - |

**Relasi:**

| Relasi | Tipe | Target |
|---|---|---|
| `recipient` | `User` | `User` |
| `actor` | `User?` | `User` |
| `message` | `Message?` | `Message` |

**Index:** (recipientId, readAt, createdAt)

---

## 4. Relasi Antar Model

| Model | Relasi | Target | Kardinalitas |
|---|---|---|---|
| `User` | `identities` | `AuthIdentity` | 1:N |
| `User` | `refreshSessions` | `RefreshSession` | 1:N |
| `User` | `verificationTokens` | `EmailVerificationToken` | 1:N |
| `User` | `settings` | `UserSettings` | N:1 |
| `User` | `presence` | `UserPresence` | N:1 |
| `User` | `ownedCommunities` | `Community` | 1:N |
| `User` | `memberships` | `CommunityMember` | 1:N |
| `User` | `invitationsCreated` | `Invitation` | 1:N |
| `User` | `sentFriendships` | `Friendship` | 1:N |
| `User` | `receivedFriendships` | `Friendship` | 1:N |
| `User` | `blocksInitiated` | `UserBlock` | 1:N |
| `User` | `blocksReceived` | `UserBlock` | 1:N |
| `User` | `messages` | `Message` | 1:N |
| `User` | `reactions` | `MessageReaction` | 1:N |
| `User` | `directMessages` | `DirectMessage` | 1:N |
| `User` | `voiceSessions` | `VoiceSession` | 1:N |
| `User` | `notificationsReceived` | `Notification` | 1:N |
| `User` | `notificationsSent` | `Notification` | 1:N |
| `User` | `sentJoinRequests` | `JoinRequest` | 1:N |
| `User` | `reviewedJoinRequests` | `JoinRequest` | 1:N |
| `User` | `directConversationsAsUserOne` | `DirectConversation` | 1:N |
| `User` | `directConversationsAsUserTwo` | `DirectConversation` | 1:N |
| `AuthIdentity` | `user` | `User` | N:1 |
| `RefreshSession` | `user` | `User` | N:1 |
| `EmailVerificationToken` | `user` | `User` | N:1 |
| `UserSettings` | `user` | `User` | N:1 |
| `UserPresence` | `user` | `User` | N:1 |
| `Friendship` | `requester` | `User` | N:1 |
| `Friendship` | `addressee` | `User` | N:1 |
| `UserBlock` | `blocker` | `User` | N:1 |
| `UserBlock` | `blocked` | `User` | N:1 |
| `Community` | `owner` | `User` | N:1 |
| `Community` | `members` | `CommunityMember` | 1:N |
| `Community` | `roles` | `Role` | 1:N |
| `Community` | `categories` | `ChannelCategory` | 1:N |
| `Community` | `channels` | `Channel` | 1:N |
| `Community` | `invitations` | `Invitation` | 1:N |
| `Community` | `joinRequests` | `JoinRequest` | 1:N |
| `CommunityMember` | `community` | `Community` | N:1 |
| `CommunityMember` | `user` | `User` | N:1 |
| `CommunityMember` | `roles` | `MemberRole` | 1:N |
| `CommunityMember` | `voiceSessions` | `VoiceSession` | 1:N |
| `Role` | `community` | `Community` | N:1 |
| `Role` | `permissions` | `RolePermission` | 1:N |
| `Role` | `memberAssignments` | `MemberRole` | 1:N |
| `Role` | `channelOverrides` | `ChannelRoleOverride` | 1:N |
| `Permission` | `roles` | `RolePermission` | 1:N |
| `Permission` | `channelOverrides` | `ChannelRoleOverridePermission` | 1:N |
| `RolePermission` | `role` | `Role` | N:1 |
| `RolePermission` | `permission` | `Permission` | N:1 |
| `MemberRole` | `member` | `CommunityMember` | N:1 |
| `MemberRole` | `role` | `Role` | N:1 |
| `ChannelCategory` | `community` | `Community` | N:1 |
| `ChannelCategory` | `channels` | `Channel` | 1:N |
| `Channel` | `community` | `Community` | N:1 |
| `Channel` | `category` | `ChannelCategory` | N:1 |
| `Channel` | `messages` | `Message` | 1:N |
| `Channel` | `roleOverrides` | `ChannelRoleOverride` | 1:N |
| `Channel` | `voiceSessions` | `VoiceSession` | 1:N |
| `ChannelRoleOverridePermission` | `override` | `ChannelRoleOverride` | N:1 |
| `ChannelRoleOverridePermission` | `permission` | `Permission` | N:1 |
| `ChannelRoleOverride` | `channel` | `Channel` | N:1 |
| `ChannelRoleOverride` | `role` | `Role` | N:1 |
| `ChannelRoleOverride` | `permissions` | `ChannelRoleOverridePermission` | 1:N |
| `Message` | `channel` | `Channel` | N:1 |
| `Message` | `author` | `User` | N:1 |
| `Message` | `replyTo` | `Message` | N:1 |
| `Message` | `replies` | `Message` | 1:N |
| `Message` | `attachments` | `MessageAttachment` | 1:N |
| `Message` | `reactions` | `MessageReaction` | 1:N |
| `Message` | `notifications` | `Notification` | 1:N |
| `MessageAttachment` | `message` | `Message` | N:1 |
| `MessageReaction` | `message` | `Message` | N:1 |
| `MessageReaction` | `user` | `User` | N:1 |
| `Invitation` | `creator` | `User` | N:1 |
| `Invitation` | `joinRequests` | `JoinRequest` | 1:N |
| `Invitation` | `community` | `Community` | N:1 |
| `JoinRequest` | `community` | `Community` | N:1 |
| `JoinRequest` | `user` | `User` | N:1 |
| `JoinRequest` | `reviewer` | `User` | N:1 |
| `JoinRequest` | `invitation` | `Invitation` | N:1 |
| `DirectConversation` | `userOne` | `User` | N:1 |
| `DirectConversation` | `userTwo` | `User` | N:1 |
| `DirectConversation` | `messages` | `DirectMessage` | 1:N |
| `DirectMessage` | `conversation` | `DirectConversation` | N:1 |
| `DirectMessage` | `author` | `User` | N:1 |
| `VoiceSession` | `channel` | `Channel` | N:1 |
| `VoiceSession` | `member` | `CommunityMember` | N:1 |
| `VoiceSession` | `user` | `User` | N:1 |
| `Notification` | `recipient` | `User` | N:1 |
| `Notification` | `actor` | `User` | N:1 |
| `Notification` | `message` | `Message` | N:1 |

---

## 5. Migrasi

Riwayat migrasi tersimpan di `migrations/app/` (Prisma 8 contract migrations):

- `20261129T2201_migration` — migrasi awal.
- `20261202T1410_add_refresh_session_family_id` — menambah kolom `familyId` pada `refresh_sessions`.
- `20261204T1525_add_authorization` — menambah model roles & permissions (authorization).

Snapshot contract tersimpan di `migrations/snapshots/`.

---

## 6. Cara Mengubah Skema

1. Edit `src/prisma/contract.prisma`.
2. Generate artefak: `npm run contract:emit` (atau `npx prisma contract emit`).
3. Commit `src/prisma/contract.json` dan `src/prisma/contract.d.ts`.
4. Buat migrasi bila diperlukan melalui CLI Prisma contract.
