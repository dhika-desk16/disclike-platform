
import {
  IsHexColor,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @Length(2, 50)
  name?: string;

  @IsOptional()
  @IsHexColor()
  color?: string | null;
}
