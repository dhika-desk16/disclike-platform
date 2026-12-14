import {
    IsNotEmpty,
    IsString,
    IsUUID,
    MaxLength,
} from 'class-validator';

export class MessageReactionEventDto {
    @IsUUID()
    communityId!: string;

    @IsUUID()
    channelId!: string;

    @IsUUID()
    messageId!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(32)
    emoji!: string;
}