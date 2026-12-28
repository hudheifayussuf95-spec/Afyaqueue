import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class OpeningHourDto {
  @ApiProperty({ example: 'Mon-Fri' })
  @IsString()
  @MinLength(2)
  day: string;

  @ApiProperty({ example: '08:00' })
  @IsString()
  open: string;

  @ApiProperty({ example: '17:00' })
  @IsString()
  close: string;
}

export class CreateClinicDto {
  @ApiProperty({ example: 'Kibera Community Health Centre' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'Nairobi' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city: string;

  @ApiProperty({ example: 'Plot 14, Olympic Road (Demo Address)' })
  @IsString()
  @MinLength(4)
  @MaxLength(200)
  address: string;

  @ApiProperty({ example: ['General Outpatient', 'Maternal & Child Checkup', 'Immunization'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  services: string[];

  @ApiPropertyOptional({ type: [OpeningHourDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpeningHourDto)
  openingHours?: OpeningHourDto[];

  @ApiPropertyOptional({ example: 15, default: 15 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(120)
  averageConsultationMinutes?: number;
}

export class UpdateClinicDto extends PartialType(CreateClinicDto) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ListClinicsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Search by clinic name, address, or service' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by city' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ description: 'Filter by offered service' })
  @IsOptional()
  @IsString()
  service?: string;
}
