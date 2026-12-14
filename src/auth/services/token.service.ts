
import {
    Injectable,
    InternalServerErrorException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

export interface AccessTokenPayload {
    sub: string;
    sid: string;
    iat?: number;
    exp?: number;
}

@Injectable()
export class TokenService {
    private readonly accessTokenExpiresIn = '15m';

    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) {

        const secret = this.configService.get<string>('JWT_SECRET');

        if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
            throw new InternalServerErrorException(
                'JWT_SECRET must contain at least 32 bytes',
            );
        }
    }


    async generateAccessToken(payload: AccessTokenPayload): Promise<string> {
        return this.jwtService.signAsync(payload, {
            secret: this.getSecret(),
            algorithm: 'HS256',
            expiresIn: this.accessTokenExpiresIn,
        });
    }


    generateRefreshToken(): string {
        return randomBytes(32).toString('base64url');
    }


    generateFamilyId(): string {
        return randomUUID();
    }


    hashRefreshToken(token: string): string {
        return createHash('sha256')
            .update(token, 'utf8')
            .digest('hex');
    }


    async verifyAccessToken(
        token: string,
    ): Promise<AccessTokenPayload> {
        return this.jwtService.verifyAsync<AccessTokenPayload>(token, {
            secret: this.getSecret(),
            algorithms: ['HS256'],
        });
    }

    private getSecret(): string {
        return this.configService.getOrThrow<string>('JWT_SECRET');
    }
}
