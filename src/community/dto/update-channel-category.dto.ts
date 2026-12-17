import {
    IsInt,
    IsOptional,
    IsString,
    Length,
    Max,
    Min,
} from 'class-validator';

export class UpdateChannelCategoryDto {

    @IsOptional()
    @IsString()
    @Length(1, 100)
    name?: string;
    
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(2147483647)
    position?: number;
}