import { IsUUID, IsDateString } from 'class-validator';

export class CreateBookingDto {
  @IsUUID()
  serviceVariationId: string;

  @IsDateString()
  startTime: string;
}
