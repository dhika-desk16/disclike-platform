
import {
    IsNotEmpty,
    IsString,
    MaxLength,
} from 'class-validator';

export class CreateMessageReactionDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(32)
    emoji!: string;
}
