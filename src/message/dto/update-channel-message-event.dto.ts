
import {
    IsNotEmpty,
    IsString,
    IsUUID,
    MaxLength,
} from 'class-validator';

export class UpdateChannelMessageEventDto {
    @IsUUID()
    communityId!: string;

    @IsUUID()
    channelId!: string;

    @IsUUID()
    messageId!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(4000)
    content!: string;
}
