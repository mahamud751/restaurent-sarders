import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { UserEntity } from '../../users/entities/user.entity';

export class LoginDto {
  @ApiProperty({ example: 'admin@pos.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'admin123' })
  @IsString()
  @MinLength(1)
  password: string;
}

export class PinLoginDto {
  @ApiProperty({ example: '1234', description: '4-6 digit PIN' })
  @IsString()
  @Matches(/^\d{4,6}$/, { message: 'pin must be 4-6 digits' })
  pin: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Alex Admin' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: '+1 555 0100', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiPropertyOptional({ example: 'http://localhost:4000/uploads/me.jpg', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  avatar?: string | null;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'admin123' })
  @IsString()
  currentPassword: string;

  @ApiProperty({ example: 'newSecret456', minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(100)
  newPassword: string;
}

export class AuthResponse {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ type: UserEntity })
  user: UserEntity;
}
