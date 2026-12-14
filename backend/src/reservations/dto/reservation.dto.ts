import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ReservationStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

const emptyToNull = () => Transform(({ value }) => (value === '' ? null : value));

export class PublicReservationDto {
  @ApiProperty({ example: 'Liam Carter' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  customerName: string;

  @ApiProperty({ example: '+1 503 555 0177' })
  @IsString()
  @Matches(/^[+()\d\s.-]{6,30}$/, { message: 'phone must be a valid phone number' })
  phone: string;

  @ApiPropertyOptional({ example: 'liam@example.com', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsEmail()
  email?: string | null;

  @ApiProperty({ example: 4, minimum: 1, maximum: 50 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  partySize: number;

  @ApiProperty({ example: '2026-12-20T19:30:00.000Z' })
  @IsISO8601()
  dateTime: string;

  @ApiPropertyOptional({ example: 'Anniversary dinner, quiet table please', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class CreateReservationDto extends PublicReservationDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  tableId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Link to an existing customer (auto-matched by phone otherwise)' })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  customerId?: string | null;

  @ApiPropertyOptional({ enum: ReservationStatus, default: ReservationStatus.CONFIRMED })
  @IsOptional()
  @IsEnum(ReservationStatus)
  status?: ReservationStatus;
}

export class UpdateReservationDto extends PartialType(CreateReservationDto) {}

export class ReservationStatusDto {
  @ApiProperty({ enum: ReservationStatus, example: ReservationStatus.CONFIRMED })
  @IsEnum(ReservationStatus)
  status: ReservationStatus;
}

export class ReservationQueryDto {
  @ApiPropertyOptional({ example: '2026-12-20', description: 'Day (YYYY-MM-DD, server-local)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;

  @ApiPropertyOptional({ enum: ReservationStatus })
  @IsOptional()
  @IsEnum(ReservationStatus)
  status?: ReservationStatus;
}

class ReservationTableRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'T5' }) name: string;
  @ApiProperty({ example: 4 }) capacity: number;
  @ApiProperty({ example: 'Terrace' }) area: string;
}

export class ReservationEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Liam Carter' }) customerName: string;
  @ApiProperty({ example: '+1 503 555 0177' }) phone: string;
  @ApiPropertyOptional({ nullable: true }) email: string | null;
  @ApiProperty({ example: 4 }) partySize: number;
  @ApiProperty() dateTime: Date;
  @ApiProperty({ enum: ReservationStatus }) status: ReservationStatus;
  @ApiPropertyOptional({ nullable: true }) notes: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) tableId: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) customerId: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiPropertyOptional({ type: ReservationTableRef, nullable: true }) table: ReservationTableRef | null;
}
