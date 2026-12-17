
import { IsIn, IsOptional } from 'class-validator';

export class FindJoinRequestsDto {

    @IsOptional()
    @IsIn(['pending', 'approved', 'rejected', 'cancelled'])
    status?: 'pending' | 'approved' | 'rejected' | 'cancelled';
}
