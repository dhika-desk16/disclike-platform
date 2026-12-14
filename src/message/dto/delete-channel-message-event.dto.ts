
import { IsUUID } from 'class-validator';

export class DeleteChannelMessageEventDto {
    @IsUUID()
    communityId!: string;

    @IsUUID()
    channelId!: string;

    @IsUUID()
    messageId!: string;
}
