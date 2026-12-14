import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { DiscountType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateDiscountDto {
  @ApiProperty({ example: 'Welcome 10%' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'WELCOME10', description: 'Stored upper-case; letters, digits, - and _' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,30}$/, { message: 'code must be 2-30 chars: letters, digits, - or _' })
  code: string;

  @ApiProperty({ enum: DiscountType, example: DiscountType.PERCENT })
  @IsEnum(DiscountType)
  type: DiscountType;

  @ApiProperty({ example: 10, description: 'Percent (0-100) for PERCENT, amount for FIXED' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  value: number;

  @ApiPropertyOptional({ example: 20, default: 0, description: 'Minimum subtotal' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minOrder?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '2027-12-31T23:59:59.000Z', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsISO8601()
  expiresAt?: string | null;
}

export class UpdateDiscountDto extends PartialType(CreateDiscountDto) {}

export class ValidateDiscountQueryDto {
  @ApiPropertyOptional({ example: 50, description: 'Order subtotal to evaluate against', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  subtotal?: number;
}

export class DiscountEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Welcome 10%' }) name: string;
  @ApiProperty({ example: 'WELCOME10' }) code: string;
  @ApiProperty({ enum: DiscountType }) type: DiscountType;
  @ApiProperty({ example: 10 }) value: number;
  @ApiProperty({ example: 0 }) minOrder: number;
  @ApiProperty() isActive: boolean;
  @ApiPropertyOptional({ nullable: true }) expiresAt: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class DiscountWithUsageEntity extends DiscountEntity {
  @ApiProperty({ example: { orders: 42 } }) _count: { orders: number };
}

export class ValidateDiscountResponse {
  @ApiProperty({ example: true }) valid: boolean;
  @ApiPropertyOptional({ type: DiscountEntity }) discount?: DiscountEntity;
  @ApiProperty({ example: 5 }) discountAmount: number;
  @ApiPropertyOptional({ example: 'Minimum order of 20.00 required' }) message?: string;
}
