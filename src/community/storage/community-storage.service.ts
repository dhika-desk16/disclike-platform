
import {
    Injectable,
    NotFoundException,
    OnModuleInit,
} from '@nestjs/common';

import {
    mkdir,
    readFile,
    unlink,
} from 'node:fs/promises';

import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const IMAGE_SIGNATURES = [
    {
        mimeType: 'image/jpeg',
        matches: (buffer: Buffer) =>
            buffer.length >= 3 &&
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff,
    },
    {
        mimeType: 'image/png',
        matches: (buffer: Buffer) =>
            buffer.length >= 8 &&
            buffer.subarray(0, 8).equals(
                Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            ),
    },
    {
        mimeType: 'image/gif',
        matches: (buffer: Buffer) =>
            buffer.length >= 6 &&
            (
                buffer.subarray(0, 6).toString('ascii') === 'GIF87a' ||
                buffer.subarray(0, 6).toString('ascii') === 'GIF89a'
            ),
    },
    {
        mimeType: 'image/webp',
        matches: (buffer: Buffer) =>
            buffer.length >= 12 &&
            buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
            buffer.subarray(8, 12).toString('ascii') === 'WEBP',
    },
] as const;

export function getCommunityUploadDirectory(): string {
    const configuredPath = process.env.UPLOAD_DIR ?? './storage/uploads';

    return resolve(process.cwd(), configuredPath);
}

@Injectable()
export class CommunityStorageService implements OnModuleInit {
    private readonly uploadDirectory = getCommunityUploadDirectory();

    async onModuleInit(): Promise<void> {
        await mkdir(this.uploadDirectory, { recursive: true });
    }

    createStorageKey(): string {
        return randomUUID();
    }

    async validateUploadedFile(
        filePath: string,
        fileSize: number,
    ): Promise<string> {
        if (fileSize <= 0 || fileSize > MAX_IMAGE_SIZE) {
            throw new Error('Invalid community image size');
        }

        const buffer = await readFile(filePath);

        const detected = IMAGE_SIGNATURES.find((signature) =>
            signature.matches(buffer),
        );

        if (!detected) {
            throw new Error('Unsupported or invalid community image');
        }

        return detected.mimeType;
    }

    async getAbsolutePath(storageKey: string): Promise<string> {
        if (
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                storageKey,
            )
        ) {
            throw new NotFoundException('Community image not found');
        }

        return join(this.uploadDirectory, storageKey);
    }

    async readFile(storageKey: string): Promise<Buffer> {
        const filePath = await this.getAbsolutePath(storageKey);

        try {
            return await readFile(filePath);
        } catch {
            throw new NotFoundException('Community image not found');
        }
    }

    async delete(storageKey: string): Promise<void> {
        try {
            const filePath = await this.getAbsolutePath(storageKey);
            await unlink(filePath);
        } catch {
            // Cleanup must not hide the original error.
        }
    }


    async detectMimeType(storageKey: string): Promise<string> {
        const buffer = await this.readFile(storageKey);

        const detected = IMAGE_SIGNATURES.find((signature) =>
            signature.matches(buffer),
        );

        if (!detected) {
            throw new NotFoundException('Invalid community image');
        }

        return detected.mimeType;
    }
}

