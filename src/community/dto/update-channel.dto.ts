import {
    IsBoolean,
    IsIn,
    IsInt,
    IsString,
    IsUUID,
    Length,
    Max,
    Min,
    ValidateIf,
} from 'class-validator';

export class UpdateChannelDto {


    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @Length(1, 100)
    name?: string;

    @ValidateIf((_, value) => value !== undefined && value !== null)
    @IsString()
    @Length(1, 1000)
    description?: string | null;

    @ValidateIf((_, value) => value !== undefined)
    @IsIn(['text', 'voice', 'announcement'])
    type?: 'text' | 'voice' | 'announcement';

    @ValidateIf((_, value) => value !== undefined && value !== null)
    @IsUUID()
    categoryId?: string | null;

    @ValidateIf((_, value) => value !== undefined)
    @IsInt()
    @Min(0)
    @Max(2147483647)
    position?: number;

    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    isPrivate?: boolean;
}