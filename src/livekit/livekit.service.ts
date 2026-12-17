
import {
    Injectable,
    InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccessToken } from 'livekit-server-sdk';
import { TrackSource } from '@livekit/protocol';

@Injectable()
export class LiveKitService {
    private readonly livekitUrl: string;
    private readonly apiKey: string;
    private readonly apiSecret: string;

    constructor(private readonly configService: ConfigService) {
        this.livekitUrl = this.configService.getOrThrow<string>('LIVEKIT_URL');
        this.apiKey = this.configService.getOrThrow<string>('LIVEKIT_API_KEY');
        this.apiSecret = this.configService.getOrThrow<string>('LIVEKIT_API_SECRET');

        if (!this.livekitUrl.startsWith('wss://')) {
            throw new InternalServerErrorException(
                'Invalid LiveKit URL configuration',
            );
        }
    }

    async createAccessToken(
        identity: string,
        roomName: string,
        participantName: string,
    ): Promise<string> {
        const token = new AccessToken(this.apiKey, this.apiSecret, {
            identity,
            name: participantName,
            ttl: '10m',
        });
        
        token.addGrant({
            roomJoin: true,
            room: roomName,
            canPublishSources: [
                TrackSource.MICROPHONE,
                TrackSource.CAMERA,
                TrackSource.SCREEN_SHARE
            ],
            canSubscribe: true,
            canPublishData: true,
        });

        return token.toJwt();
    }

    getServerUrl(): string {
        return this.livekitUrl;
    }
}
