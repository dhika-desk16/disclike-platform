
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PermissionsService {
    constructor(private readonly prisma: PrismaService) { }


    async findAll() {
        return this.prisma.db.orm.public.Permission
            .all();
    }


    async findByCode(code: string) {
        return this.prisma.db.orm.public.Permission
            .where({ code })
            .first();
    }
}
