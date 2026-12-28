import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../common/enums/role.enum';

export class RegisterDto {
  @ApiProperty({ example: 'Amina Ochieng' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName: string;

  @ApiProperty({ example: 'amina.demo@afyaqueue.test' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'DemoPass123!', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiPropertyOptional({ enum: UserRole, default: UserRole.PATIENT })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ description: 'Optional clinic ObjectId for clinic_staff accounts' })
  @IsOptional()
  @IsMongoId()
  clinicId?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'amina.demo@afyaqueue.test' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'DemoPass123!' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty({ description: 'Opaque refresh token returned by login or previous refresh' })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}

export class LogoutDto {
  @ApiProperty({ description: 'Refresh token whose session family should be revoked' })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
