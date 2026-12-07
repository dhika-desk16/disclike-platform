
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ChannelOverridePermissionDto {
  @IsString()
  permission!: string;

  @IsIn(['allow', 'deny'])
  effect!: 'allow' | 'deny';
}

export class ChannelOverrideDto {
  @IsUUID()
  roleId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ChannelOverridePermissionDto)
  permissions!: ChannelOverridePermissionDto[];
}
