
import { db } from '../db.js';

const permissions = [
    {
        code: 'role.create',
        description: 'Allows creating roles in a community',
    },
    {
        code: 'role.view',
        description: 'Allows viewing roles in a community',
    },
    {
        code: 'role.manage',
        description: 'Allows updating and deleting roles in a community',
    },
    {
        code: 'invitation.create',
        description: 'Allows creating invitations to join a community',
    },
    {
        code: 'invitation.view',
        description: 'Allows viewing community invitations',
    },
    {
        code: 'invitation.manage',
        description: 'Allows revoking community invitations',
    },
    {
        code: 'channel.create',
        description: 'Allows creating channels in a community',
    },
    {
        code: 'channel.view',
        description: 'Allows viewing channels in a community',
    },
    {
        code: 'channel.manage',
        description: 'Allows updating and deleting channels in a community',
    },
    {
        code: 'message.create',
        description: 'Allows sending messages in a channel',
    },
    {
        code: 'message.manage',
        description: 'Allows managing messages in a channel',
    },
    {
        code: 'message.react',
        description: 'Allows adding and removing reactions to messages',
    },
];

async function main() {


    for (const permission of permissions) {
        const existing = await db.orm.public.Permission
            .where({ code: permission.code })
            .first();

        if (existing) {
            console.log(`Permission already exists: ${permission.code}`);
            continue;
        }

        await db.orm.public.Permission.create(permission);

        console.log(`Permission created: ${permission.code}`);
    }


    const ownerRoles = await db.orm.public.Role
        .where({ name: 'Owner', isManaged: true })
        .all();


    for (const role of ownerRoles) {
        for (const permission of permissions) {
            const permissionRecord = await db.orm.public.Permission
                .where({ code: permission.code })
                .first();

            if (!permissionRecord) {
                throw new Error(`Permission not found: ${permission.code}`);
            }

            const existingAssignment = await db.orm.public.RolePermission
                .where({
                    roleId: role.id,
                    permissionId: permissionRecord.id,
                })
                .first();

            if (existingAssignment) {
                continue;
            }

            await db.orm.public.RolePermission.create({
                roleId: role.id,
                permissionId: permissionRecord.id,
            });

            console.log(
                `Permission ${permission.code} assigned to Owner: ${role.communityId}`,
            );
        }
    }

    const memberPermissionCodes = [
        'message.create',
        'message.react',
    ];

    const memberPermissions = [];

    for (const code of memberPermissionCodes) {
        const permissionRecord = await db.orm.public.Permission
            .where({ code })
            .first();

        if (!permissionRecord) {
            throw new Error(`Permission not found: ${code}`);
        }

        memberPermissions.push(permissionRecord);
    }


    const memberRoles = await db.orm.public.Role
        .where({ isDefault: true })
        .all();


    for (const role of memberRoles) {
        for (const permission of memberPermissions) {
            const existingAssignment = await db.orm.public.RolePermission
                .where({
                    roleId: role.id,
                    permissionId: permission.id,
                })
                .first();

            if (existingAssignment) {
                continue;
            }

            await db.orm.public.RolePermission.create({
                roleId: role.id,
                permissionId: permission.id,
            });

            console.log(
                `Permission ${permission.code} assigned to Member: ${role.communityId}`,
            );
        }
    }
}

main()
    .catch((error) => {
        console.error('Permission seeding failed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await db.close();
    });
