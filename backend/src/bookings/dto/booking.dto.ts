import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { BookingStatus } from '../../common/enums/booking-status.enum';

export class CreateBookingDto {
  @ApiProperty({ example: '65f1a2b3c4d5e6f7a8b9c0d2' })
  @IsMongoId()
  slotId: string;

  @ApiProperty({
    example: 'Routine blood pressure check (scheduling note only, no medical diagnosis)',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  visitReason: string;

  @ApiPropertyOptional({
    example: 'Samuel Kiprop (Demo Walk-in)',
    description: 'Walk-in patient name when clinic_staff books on behalf of a patient',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  walkInPatientName?: string;
}

export class UpdateBookingNoteDto {
  @ApiProperty({ example: 'Follow-up immunization card review' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  visitReason: string;
}

export class UpdateBookingStatusDto {
  @ApiProperty({ enum: BookingStatus, example: BookingStatus.CHECKED_IN })
  @IsEnum(BookingStatus)
  status: BookingStatus;

  @ApiPropertyOptional({
    description: 'Optional observed wait time in minutes when checking in (defaults to calculated difference)',
    minimum: 0,
    maximum: 480,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(480)
  waitTimeMinutes?: number;
}

export class ListBookingsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by clinic ID (clinic_staff only)' })
  @IsOptional()
  @IsMongoId()
  clinicId?: string;

  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
}
