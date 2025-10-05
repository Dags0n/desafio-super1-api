import { IsOptional, IsUUID, IsString } from 'class-validator';

export class FindServicesQueryDto {
  @IsOptional()
  @IsUUID()
  serviceTypeId?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
