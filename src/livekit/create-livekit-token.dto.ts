
import { IsUUID } from 'class-validator';

export class CreateLiveKitTokenDto {
  @IsUUID()
  communityId!: string;

  @IsUUID()
  channelId!: string;
}
