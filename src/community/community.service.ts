import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCommunityDto } from './dto/create-community.dto.js';
import { randomBytes } from 'node:crypto';
import { UpdateCommunityDto } from './dto/update-community.dto.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';
import { CommunityStorageService } from './storage/community-storage.service.js';

@Injectable()
export class CommunityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly communityStorage: CommunityStorageService,) { }




  async create(
    userId: string,
    dto: CreateCommunityDto,
    file?: Express.Multer.File,
  ) {
    let iconStorageKey: string | null = null;

    if (file) {
      try {
        await this.communityStorage.validateUploadedFile(
          file.path,
          file.size,
        );

        iconStorageKey = file.filename;
      } catch {
        await this.communityStorage.delete(file.filename);

        throw new BadRequestException(
          'Invalid community image. Only JPEG, PNG, GIF, and WEBP up to 5 MB are allowed.',
        );
      }
    }

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const community = await tx.orm.public.Community.create({
          ownerId: userId,
          name: dto.name,
          description: dto.description ?? null,
          iconUrl: iconStorageKey,
          visibility: dto.visibility ?? 'private',
        });

        const member = await tx.orm.public.CommunityMember.create({
          communityId: community.id,
          userId,
        });

        const ownerRole = await tx.orm.public.Role.create({
          communityId: community.id,
          name: 'Owner',
          position: 100,
          isManaged: true,
          isDefault: false,
        });

        const memberRole = await tx.orm.public.Role.create({
          communityId: community.id,
          name: 'Member',
          position: 0,
          isManaged: false,
          isDefault: true,
        });

        await tx.orm.public.MemberRole.create({
          memberId: member.id,
          roleId: ownerRole.id,
        });

        const ownerPermissions = [
          'role.create',
          'role.view',
          'role.manage',
          'invitation.create',
          'invitation.view',
          'invitation.manage',
          'channel.create',
          'channel.view',
          'channel.manage',
          'message.create',
          'message.manage',
        ];

        for (const code of ownerPermissions) {
          const permission = await tx.orm.public.Permission
            .where({ code })
            .first();

          if (!permission) {
            throw new InternalServerErrorException(
              `Permission "${code}" is not registered`,
            );
          }

          await tx.orm.public.RolePermission.create({
            roleId: ownerRole.id,
            permissionId: permission.id,
          });
        }

        const messageCreatePermission =
          await tx.orm.public.Permission
            .where({ code: 'message.create' })
            .first();

        if (!messageCreatePermission) {
          throw new InternalServerErrorException(
            'Permission "message.create" is not registered',
          );
        }

        await tx.orm.public.RolePermission.create({
          roleId: memberRole.id,
          permissionId: messageCreatePermission.id,
        });

        return community;
      });
    } catch (error) {
      if (iconStorageKey) {
        await this.communityStorage.delete(iconStorageKey);
      }

      throw error;
    }
  }

  async getCommunityIcon(
    communityId: string,
    userId: string,
  ) {
    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }

    if (!community.iconUrl) {
      throw new NotFoundException('Community image not found');
    }

    // Private community images are visible only to active members.
    if (community.visibility === 'private') {
      const membership = await this.prisma.db.orm.public.CommunityMember
        .where({
          communityId,
          userId,
          status: 'active',
        })
        .first();

      if (!membership) {
        throw new ForbiddenException(
          'You do not have access to this community',
        );
      }
    }

    const mimeType = await this.communityStorage.detectMimeType(
      community.iconUrl,
    );

    const buffer = await this.communityStorage.readFile(
      community.iconUrl,
    );

    return {
      buffer,
      mimeType,
    };
  }


  async join(communityId: string, userId: string) {
    return this.prisma.db.transaction(async (tx) => {

      const user = await tx.orm.public.User
        .where({ id: userId })
        .forNoKeyUpdate()
        .first();

      if (!user) {
        throw new NotFoundException('User not found');
      }


      const community = await tx.orm.public.Community
        .where({ id: communityId })
        .first();

      if (!community) {
        throw new NotFoundException('Community not found');
      }


      if (community.visibility !== 'public') {
        throw new ForbiddenException(
          'Private community requires an invitation',
        );
      }


      const existingMember = await tx.orm.public.CommunityMember
        .where({ communityId, userId })
        .first();

      if (existingMember?.status === 'active') {
        throw new ConflictException('Already a community member');
      }

      if (existingMember?.status === 'banned') {
        throw new ForbiddenException('You are banned from this community');
      }


      const defaultRole = await tx.orm.public.Role
        .where({
          communityId,
          isDefault: true,
        })
        .first();

      if (!defaultRole) {
        throw new InternalServerErrorException(
          'Default member role is not configured',
        );
      }

      let member;

      if (existingMember) {

        await tx.orm.public.MemberRole
          .where({ memberId: existingMember.id })
          .deleteAll();


        await tx.orm.public.CommunityMember
          .where({ id: existingMember.id })
          .updateAll({
            status: 'active',
            leftAt: null,
            joinedAt: new Date(),
          });

        member = await tx.orm.public.CommunityMember
          .where({ id: existingMember.id })
          .first();
      } else {

        member = await tx.orm.public.CommunityMember.create({
          communityId,
          userId,
        });
      }

      if (!member) {
        throw new InternalServerErrorException(
          'Failed to create community membership',
        );
      }


      await tx.orm.public.MemberRole.create({
        memberId: member.id,
        roleId: defaultRole.id,
      });

      return member;
    });
  }

  async leave(communityId: string, userId: string) {
    return this.prisma.db.transaction(async (tx) => {

      const community = await tx.orm.public.Community
        .where({ id: communityId })
        .first();

      if (!community) {
        throw new NotFoundException('Community not found');
      }


      if (community.ownerId === userId) {
        throw new ForbiddenException(
          'Community owner cannot leave the community',
        );
      }


      const member = await tx.orm.public.CommunityMember
        .where({ communityId, userId })
        .forUpdate()
        .first();

      if (!member) {
        throw new ForbiddenException(
          'You are not a member of this community',
        );
      }

      if (member.status === 'banned') {
        throw new ForbiddenException(
          'Banned members cannot leave the community',
        );
      }

      if (member.status !== 'active') {
        throw new ConflictException(
          'You are not an active member of this community',
        );
      }


      await tx.orm.public.MemberRole
        .where({ memberId: member.id })
        .deleteAll();


      await tx.orm.public.CommunityMember
        .where({ id: member.id })
        .updateAll({
          status: 'left',
          leftAt: new Date(),
        });


      const updatedMember = await tx.orm.public.CommunityMember
        .where({ id: member.id })
        .first();

      if (!updatedMember) {
        throw new InternalServerErrorException(
          'Failed to update community membership',
        );
      }

      return updatedMember;
    });
  }

  async findPublicCommunities(limit = 20) {

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException(
        'Limit must be between 1 and 50',
      );
    }


    const communities = await this.prisma.db.orm.public.Community
      .where({ visibility: 'public' })
      .orderBy((community) => community.createdAt.desc())
      .limit(limit + 1)
      .all();

    const hasMore = communities.length > limit;


    const items = communities.slice(0, limit).map((community) => ({
      id: community.id,
      name: community.name,
      description: community.description,
      iconUrl: community.iconUrl,
      visibility: community.visibility,
      createdAt: community.createdAt,
    }));

    return {
      items,
      limit,
      hasMore,
    };
  }

  async findMyCommunities(userId: string) {
    const memberships = await this.prisma.db.orm.public.CommunityMember
      .where({
        userId,
        status: 'active',
      })
      .all();

    const items = await Promise.all(
      memberships.map(async (membership) => {
        const community = await this.prisma.db.orm.public.Community
          .where({ id: membership.communityId })
          .first();

        if (!community) {
          return null;
        }

        return {
          id: community.id,
          name: community.name,
          description: community.description,
          iconUrl: community.iconUrl,
          visibility: community.visibility,
          joinedAt: membership.joinedAt,
          createdAt: community.createdAt,
          isOwner: community.ownerId === userId,
        };
      }),
    );

    return {
      items: items.filter((community) => community !== null),
      total: items.filter((community) => community !== null).length,
    };
  }

  async findOne(communityId: string, userId: string) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    if (community.visibility === 'private') {
      const member = await this.prisma.db.orm.public.CommunityMember
        .where({
          communityId,
          userId,
          status: 'active',
        })
        .first();

      if (!member) {
        throw new ForbiddenException(
          'You do not have access to this community',
        );
      }
    }


    return {
      id: community.id,
      ownerId: community.ownerId,
      name: community.name,
      description: community.description,
      iconUrl: community.iconUrl,
      visibility: community.visibility,
      createdAt: community.createdAt,
      updatedAt: community.updatedAt,
    };
  }



  async createInvitation(
    communityId: string,
    userId: string,
    dto: CreateInvitationDto,
  ) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    const expiresAt = dto.expiresAt
      ? new Date(dto.expiresAt)
      : null;

    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'Invitation expiration must be in the future',
      );
    }


    const code = randomBytes(32).toString('base64url');


    const invitation = await this.prisma.db.orm.public.Invitation.create({
      communityId,
      code,
      createdById: userId,
      maxUses: dto.maxUses ?? null,
      expiresAt,
      requiresApproval: dto.requiresApproval ?? false,
    });


    return {
      id: invitation.id,
      communityId: invitation.communityId,
      code: invitation.code,
      maxUses: invitation.maxUses,
      useCount: invitation.useCount,
      expiresAt: invitation.expiresAt,
      requiresApproval: invitation.requiresApproval,
      revokedAt: invitation.revokedAt,
      createdAt: invitation.createdAt,
    };
  }

  async findInvitations(communityId: string) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    const invitations = await this.prisma.db.orm.public.Invitation
      .where({ communityId })
      .orderBy((invitation) => invitation.createdAt.desc())
      .all();


    return invitations.map((invitation) => ({
      id: invitation.id,
      communityId: invitation.communityId,
      code: invitation.code,
      maxUses: invitation.maxUses,
      useCount: invitation.useCount,
      expiresAt: invitation.expiresAt,
      requiresApproval: invitation.requiresApproval,
      revokedAt: invitation.revokedAt,
      createdAt: invitation.createdAt,
    }));
  }



  async revokeInvitation(
    communityId: string,
    invitationId: string,
  ) {

    const invitation = await this.prisma.db.orm.public.Invitation
      .where({
        id: invitationId,
        communityId,
      })
      .first();

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }


    if (invitation.revokedAt) {
      throw new ConflictException('Invitation has already been revoked');
    }


    const revokedInvitation = await this.prisma.db.orm.public.Invitation
      .where({
        id: invitationId,
        communityId,
      })
      .update({
        revokedAt: new Date(),
      });

    if (!revokedInvitation) {
      throw new NotFoundException('Invitation not found');
    }

    return {
      id: revokedInvitation.id,
      communityId: revokedInvitation.communityId,
      maxUses: revokedInvitation.maxUses,
      useCount: revokedInvitation.useCount,
      expiresAt: revokedInvitation.expiresAt,
      requiresApproval: revokedInvitation.requiresApproval,
      revokedAt: revokedInvitation.revokedAt,
      createdAt: revokedInvitation.createdAt,
    };
  }


  async joinWithInvitation(code: string, userId: string) {
    return this.prisma.db.transaction(async (tx) => {

      const user = await tx.orm.public.User
        .where({ id: userId })
        .forNoKeyUpdate()
        .first();

      if (!user) {
        throw new NotFoundException('User not found');
      }


      const invitation = await tx.orm.public.Invitation
        .where({ code })
        .forUpdate()
        .first();

      if (!invitation) {
        throw new NotFoundException('Invitation not found');
      }


      if (invitation.revokedAt) {
        throw new BadRequestException('Invitation has been revoked');
      }


      if (
        invitation.expiresAt &&
        invitation.expiresAt.getTime() <= Date.now()
      ) {
        throw new BadRequestException('Invitation has expired');
      }


      if (
        invitation.maxUses !== null &&
        invitation.useCount >= invitation.maxUses
      ) {
        throw new ConflictException('Invitation usage limit reached');
      }


      const community = await tx.orm.public.Community
        .where({ id: invitation.communityId })
        .first();

      if (!community) {
        throw new NotFoundException('Community not found');
      }


      const existingMember = await tx.orm.public.CommunityMember
        .where({
          communityId: invitation.communityId,
          userId,
        })
        .first();

      if (existingMember?.status === 'active') {
        throw new ConflictException('Already a community member');
      }

      if (existingMember?.status === 'banned') {
        throw new ForbiddenException('You are banned from this community');
      }


      if (invitation.requiresApproval) {

        const existingRequest = await tx.orm.public.JoinRequest
          .where({
            communityId: invitation.communityId,
            userId,
            status: 'pending',
          })
          .first();

        if (existingRequest) {
          throw new ConflictException('Join request already pending');
        }

        const joinRequest = await tx.orm.public.JoinRequest.create({
          communityId: invitation.communityId,
          userId,
          invitationId: invitation.id,
        });

        return {
          message: 'Join request submitted successfully',
          status: joinRequest.status,
          requestId: joinRequest.id,
          communityId: joinRequest.communityId,
        };
      }


      const defaultRole = await tx.orm.public.Role
        .where({
          communityId: invitation.communityId,
          isDefault: true,
        })
        .first();

      if (!defaultRole) {
        throw new InternalServerErrorException(
          'Default member role is not configured',
        );
      }

      let member;


      if (existingMember) {
        await tx.orm.public.MemberRole
          .where({ memberId: existingMember.id })
          .deleteAll();

        await tx.orm.public.CommunityMember
          .where({ id: existingMember.id })
          .updateAll({
            status: 'active',
            leftAt: null,
            joinedAt: new Date(),
          });

        member = await tx.orm.public.CommunityMember
          .where({ id: existingMember.id })
          .first();
      } else {

        member = await tx.orm.public.CommunityMember.create({
          communityId: invitation.communityId,
          userId,
        });
      }

      if (!member) {
        throw new InternalServerErrorException(
          'Failed to create community membership',
        );
      }


      await tx.orm.public.MemberRole.create({
        memberId: member.id,
        roleId: defaultRole.id,
      });


      await tx.orm.public.Invitation
        .where({ id: invitation.id })
        .updateAll({
          useCount: invitation.useCount + 1,
        });

      return {
        message: 'Successfully joined community',
        communityId: invitation.communityId,
        member,
      };
    });
  }



  async findJoinRequests(
    communityId: string,
    status?: 'pending' | 'approved' | 'rejected' | 'cancelled',
  ) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    const requests = status
      ? await this.prisma.db.orm.public.JoinRequest
        .where({ communityId, status })
        .all()
      : await this.prisma.db.orm.public.JoinRequest
        .where({ communityId })
        .all();


    const items = await Promise.all(
      requests.map(async (request) => {
        const user = await this.prisma.db.orm.public.User
          .where({ id: request.userId })
          .first();

        const invitation = request.invitationId
          ? await this.prisma.db.orm.public.Invitation
            .where({ id: request.invitationId })
            .first()
          : null;

        return {
          id: request.id,
          status: request.status,
          message: request.message,
          createdAt: request.createdAt,
          reviewedAt: request.reviewedAt,
          user: user
            ? {
              id: user.id,
              username: user.username,
              displayName: user.displayName,
              avatarUrl: user.avatarUrl,
            }
            : null,
          invitation: invitation
            ? {
              id: invitation.id,
              requiresApproval: invitation.requiresApproval,
              maxUses: invitation.maxUses,
              useCount: invitation.useCount,
              expiresAt: invitation.expiresAt,
            }
            : null,
        };
      }),
    );

    return {
      items,
      total: items.length,
    };
  }


  async approveJoinRequest(
    communityId: string,
    requestId: string,
    reviewerId: string,
  ) {
    return this.prisma.db.transaction(async (tx) => {

      const initialRequest = await tx.orm.public.JoinRequest
        .where({ id: requestId, communityId })
        .first();

      if (!initialRequest) {
        throw new NotFoundException('Join request not found');
      }

      if (!initialRequest.invitationId) {
        throw new BadRequestException('Join request has no invitation');
      }


      const user = await tx.orm.public.User
        .where({ id: initialRequest.userId })
        .forNoKeyUpdate()
        .first();

      if (!user) {
        throw new NotFoundException('User not found');
      }


      const invitation = await tx.orm.public.Invitation
        .where({ id: initialRequest.invitationId })
        .forUpdate()
        .first();

      if (!invitation || invitation.communityId !== communityId) {
        throw new NotFoundException('Invitation not found');
      }


      const joinRequest = await tx.orm.public.JoinRequest
        .where({ id: requestId, communityId })
        .forUpdate()
        .first();

      if (!joinRequest) {
        throw new NotFoundException('Join request not found');
      }

      if (
        joinRequest.userId !== initialRequest.userId ||
        joinRequest.invitationId !== initialRequest.invitationId
      ) {
        throw new ConflictException('Join request has changed');
      }

      if (joinRequest.status !== 'pending') {
        throw new ConflictException('Join request is not pending');
      }


      if (invitation.revokedAt) {
        throw new BadRequestException('Invitation has been revoked');
      }

      if (
        invitation.expiresAt &&
        invitation.expiresAt.getTime() <= Date.now()
      ) {
        throw new BadRequestException('Invitation has expired');
      }

      if (
        invitation.maxUses !== null &&
        invitation.useCount >= invitation.maxUses
      ) {
        throw new ConflictException('Invitation usage limit reached');
      }


      const defaultRole = await tx.orm.public.Role
        .where({ communityId, isDefault: true })
        .first();

      if (!defaultRole) {
        throw new InternalServerErrorException(
          'Default member role is not configured',
        );
      }


      const existingMember = await tx.orm.public.CommunityMember
        .where({
          communityId,
          userId: joinRequest.userId,
        })
        .first();

      if (existingMember?.status === 'active') {
        throw new ConflictException('User is already a community member');
      }

      if (existingMember?.status === 'banned') {
        throw new ForbiddenException('User is banned from this community');
      }

      let member;

      if (existingMember) {

        await tx.orm.public.MemberRole
          .where({ memberId: existingMember.id })
          .deleteAll();

        await tx.orm.public.CommunityMember
          .where({ id: existingMember.id })
          .updateAll({
            status: 'active',
            joinedAt: new Date(),
            leftAt: null,
          });

        member = await tx.orm.public.CommunityMember
          .where({ id: existingMember.id })
          .first();
      } else {

        member = await tx.orm.public.CommunityMember.create({
          communityId,
          userId: joinRequest.userId,
        });
      }

      if (!member) {
        throw new InternalServerErrorException(
          'Failed to create community membership',
        );
      }


      await tx.orm.public.MemberRole.create({
        memberId: member.id,
        roleId: defaultRole.id,
      });


      const reviewedAt = new Date();

      await tx.orm.public.JoinRequest
        .where({ id: requestId })
        .updateAll({
          status: 'approved',
          reviewedById: reviewerId,
          reviewedAt,
        });


      await tx.orm.public.Invitation
        .where({ id: invitation.id })
        .updateAll({
          useCount: invitation.useCount + 1,
        });

      return {
        message: 'Join request approved successfully',
        requestId,
        status: 'approved',
        reviewedAt,
        member,
      };
    });
  }

  async rejectJoinRequest(
    communityId: string,
    requestId: string,
    reviewerId: string,
  ) {
    return this.prisma.db.transaction(async (tx) => {

      const initialRequest = await tx.orm.public.JoinRequest
        .where({ id: requestId, communityId })
        .first();

      if (!initialRequest) {
        throw new NotFoundException('Join request not found');
      }


      const user = await tx.orm.public.User
        .where({ id: initialRequest.userId })
        .forNoKeyUpdate()
        .first();

      if (!user) {
        throw new NotFoundException('User not found');
      }


      const joinRequest = await tx.orm.public.JoinRequest
        .where({ id: requestId, communityId })
        .forUpdate()
        .first();

      if (!joinRequest) {
        throw new NotFoundException('Join request not found');
      }

      if (joinRequest.status !== 'pending') {
        throw new ConflictException('Join request is not pending');
      }


      const reviewedAt = new Date();

      await tx.orm.public.JoinRequest
        .where({ id: requestId })
        .updateAll({
          status: 'rejected',
          reviewedById: reviewerId,
          reviewedAt,
        });

      return {
        message: 'Join request rejected successfully',
        requestId,
        status: 'rejected',
        reviewedAt,
      };
    });
  }


  async cancelJoinRequest(
    communityId: string,
    requestId: string,
    userId: string,
  ) {
    return this.prisma.db.transaction(async (tx) => {

      const initialRequest = await tx.orm.public.JoinRequest
        .where({ id: requestId, communityId })
        .first();

      if (!initialRequest) {
        throw new NotFoundException('Join request not found');
      }


      if (initialRequest.userId !== userId) {
        throw new ForbiddenException(
          'You can only cancel your own join request',
        );
      }


      const user = await tx.orm.public.User
        .where({ id: userId })
        .forNoKeyUpdate()
        .first();

      if (!user) {
        throw new NotFoundException('User not found');
      }


      const joinRequest = await tx.orm.public.JoinRequest
        .where({ id: requestId, communityId })
        .forUpdate()
        .first();

      if (!joinRequest) {
        throw new NotFoundException('Join request not found');
      }


      if (joinRequest.status !== 'pending') {
        throw new ConflictException(
          'Join request is not pending',
        );
      }


      await tx.orm.public.JoinRequest
        .where({ id: requestId })
        .updateAll({
          status: 'cancelled',
        });

      return {
        message: 'Join request cancelled successfully',
        requestId,
        status: 'cancelled',
      };
    });
  }

  async updateCommunity(
    communityId: string,
    userId: string,
    dto: UpdateCommunityDto,
  ) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }

    if (community.ownerId !== userId) {
      throw new ForbiddenException(
        'Only the community owner can update the community',
      );
    }

    const updateData = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    ) as {
      name?: string;
      description?: string | null;
      visibility?: 'public' | 'private';
    };

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('No valid fields provided for update');
    }

    if (
      updateData.visibility !== undefined &&
      !['public', 'private'].includes(updateData.visibility)
    ) {
      throw new BadRequestException(
        'Visibility must be either "public" or "private"',
      );
    }

    await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .update(updateData);

    const updatedCommunity = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    return {
      message: 'Community updated successfully',
      community: updatedCommunity,
    };
  }


  async findMembers(
    communityId: string,
    userId: string,
    limit = 20,
    offset = 0,
  ) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException(
        'Limit must be between 1 and 50',
      );
    }

    if (!Number.isInteger(offset) || offset < 0) {
      throw new BadRequestException(
        'Offset must be a non-negative integer',
      );
    }

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    if (community.visibility === 'private') {
      const member = await this.prisma.db.orm.public.CommunityMember
        .where({ communityId, userId, status: 'active' })
        .first();

      if (!member) {
        throw new ForbiddenException(
          'You do not have access to this community',
        );
      }
    }


    const aggregate = await this.prisma.db.orm.public.CommunityMember
      .where({ communityId, status: 'active' })
      .aggregate((a) => ({
        total: a.count(),
      }));

    const total = aggregate.total;


    const memberships = await this.prisma.db.orm.public.CommunityMember
      .where({ communityId, status: 'active' })
      .orderBy((m) => m.joinedAt.desc())
      .offset(offset)
      .limit(limit)
      .all();

    const items = await Promise.all(
      memberships.map(async (membership) => {
        const user = await this.prisma.db.orm.public.User
          .where({ id: membership.userId })
          .first();

        return {
          id: membership.id,
          user: user
            ? {
              id: user.id,
              username: user.username,
              displayName: user.displayName,
              avatarUrl: user.avatarUrl,
            }
            : null,
          nickname: membership.nickname,
          joinedAt: membership.joinedAt,
        };
      }),
    );

    return {
      items,
      total,
      limit,
      offset,
    };
  }


  async deleteCommunity(communityId: string, userId: string) {
    return this.prisma.db.transaction(async (tx) => {

      const community = await tx.orm.public.Community
        .where({ id: communityId })
        .first();

      if (!community) {
        throw new NotFoundException('Community not found');
      }


      if (community.ownerId !== userId) {
        throw new ForbiddenException(
          'Only the community owner can delete this community',
        );
      }


      await tx.orm.public.Community
        .where({ id: communityId })
        .deleteAll();

      return {
        message: 'Community deleted successfully',
      };
    });
  }



}