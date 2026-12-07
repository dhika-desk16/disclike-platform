
import {
    IsBoolean,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    Length,
    Max,
    Min,
} from 'class-validator';

export class CreateChannelDto {

    @IsString()
    @Length(1, 100)
    name!: string;


    @IsOptional()
    @IsString()
    @Length(1, 1000)
    description?: string;


    @IsOptional()
    @IsIn(['text', 'voice', 'announcement'])
    type?: 'text' | 'voice' | 'announcement';


    @IsOptional()
    @IsUUID()
    categoryId?: string;


    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(2147483647)
    position?: number;


    @IsOptional()
    @IsBoolean()
    isPrivate?: boolean;
}
