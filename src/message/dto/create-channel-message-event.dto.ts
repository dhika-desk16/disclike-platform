
import {
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
} from 'class-validator';

export class CreateChannelMessageEventDto {
    @IsUUID()
    communityId!: string;

    @IsUUID()
    channelId!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(4000)
    content!: string;

    @IsOptional()
    @IsUUID()
    replyToId?: string;
}
