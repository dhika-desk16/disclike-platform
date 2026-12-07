import {
    IsInt,
    IsString,
    Length,
    Max,
    Min,
    IsOptional,
} from 'class-validator';

export class CreateChannelCategoryDto {

    @IsString()
    @Length(1, 100)
    name!: string;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(2147483647)
    position?: number;
}