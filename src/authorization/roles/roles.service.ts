
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) { }


  async create(communityId: string, dto: CreateRoleDto) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    const existingRole = await this.prisma.db.orm.public.Role
      .where({ communityId, name: dto.name })
      .first();

    if (existingRole) {
      throw new ConflictException('Role name already exists');
    }


    try {
      return await this.prisma.db.orm.public.Role.create({
        communityId,
        name: dto.name,
        color: dto.color ?? null,
      });
    } catch (error) {

      const duplicate = await this.prisma.db.orm.public.Role
        .where({ communityId, name: dto.name })
        .first();

      if (duplicate) {
        throw new ConflictException('Role name already exists');
      }

      throw error;
    }
  }


  async findAll(communityId: string) {

    const community = await this.prisma.db.orm.public.Community
      .where({ id: communityId })
      .first();

    if (!community) {
      throw new NotFoundException('Community not found');
    }


    return this.prisma.db.orm.public.Role
      .where({ communityId })
      .all();
  }


  async update(
    communityId: string,
    roleId: string,
    dto: UpdateRoleDto,
  ) {

    const role = await this.prisma.db.orm.public.Role
      .where({ id: roleId, communityId })
      .first();

    if (!role) {
      throw new NotFoundException('Role not found');
    }


    if (role.isManaged || role.isDefault) {
      throw new ConflictException('This role cannot be modified');
    }


    if (dto.name !== undefined && dto.name !== role.name) {
      const existingRole = await this.prisma.db.orm.public.Role
        .where({ communityId, name: dto.name })
        .first();

      if (existingRole) {
        throw new ConflictException('Role name already exists');
      }
    }


    const data: {
      name?: string;
      color?: string | null;
    } = {};

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.color !== undefined) data.color = dto.color;


    if (Object.keys(data).length === 0) {
      return role;
    }


    await this.prisma.db.orm.public.Role
      .where({ id: roleId, communityId })
      .updateAll(data);


    return this.prisma.db.orm.public.Role
      .where({ id: roleId, communityId })
      .first();
  }

  async remove(communityId: string, roleId: string) {
    const role = await this.prisma.db.orm.public.Role
      .where({ id: roleId, communityId })
      .first();

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    if (role.isManaged || role.isDefault) {
      throw new ConflictException('This role cannot be deleted');
    }

    const memberAssignment = await this.prisma.db.orm.public.MemberRole
      .where({ roleId })
      .first();

    if (memberAssignment) {
      throw new ConflictException(
        'Role is assigned to community members',
      );
    }

    const channelOverride = await this.prisma.db.orm.public.ChannelRoleOverride
      .where({ roleId })
      .first();

    if (channelOverride) {
      throw new ConflictException(
        'Role is used in channel overrides',
      );
    }

    await this.prisma.db.orm.public.Role
      .where({ id: roleId, communityId })
      .delete();

    return {
      message: 'Role deleted successfully',
    };
  }
}
