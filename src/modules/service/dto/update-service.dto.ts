import {
  IsString,
  IsOptional,
  IsArray,
  IsNumber,
  Min,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

class ServiceVariationDto {
  @IsUUID()
  @IsOptional()
  id?: string;

  @IsString()
  name: string;

  @Transform(({ value }) => Number(value))
  @Min(0)
  @IsNumber()
  price: number;

  @IsNumber()
  @Min(1)
  durationMinutes: number;
}

export class UpdateServiceDto {
  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUUID()
  serviceTypeId: string;

  @IsArray()
  @IsOptional()
  photos?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ServiceVariationDto)
  variations: ServiceVariationDto[];

  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  variationIdsToDelete?: string[];
}
