
import {
  IsHexColor,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class CreateRoleDto {
  @IsString()
  @Length(2, 50)
  name!: string;

  @IsOptional()
  @IsHexColor()
  color?: string;
}
