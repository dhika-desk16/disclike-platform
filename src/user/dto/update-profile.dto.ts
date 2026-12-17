import { Transform } from 'class-transformer';
import {
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUrl,
    Length,
    MaxLength,
    Matches,
} from 'class-validator';

export class UpdateProfileDto {
    @IsOptional()
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @Length(3, 30)
    @Matches(/^[a-zA-Z0-9_]+$/, {
        message: 'Username may only contain letters, numbers, and underscores',
    })
    username?: string;

    @IsOptional()
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    displayName?: string;

    @IsOptional()
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @MaxLength(300)
    bio?: string | null;

    @IsOptional()
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsUrl({
        protocols: ['http', 'https'],
        require_protocol: true,
    })
    @MaxLength(2048)
    avatarUrl?: string | null;
}
