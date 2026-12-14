import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

export class SettingsEntity {
  @ApiProperty({ example: 'default' }) id: string;
  @ApiProperty({ example: "Sarder's Kitchen" }) restaurantName: string;
  @ApiPropertyOptional({ example: 'Modern kitchen, timeless taste', nullable: true }) tagline: string | null;
  @ApiPropertyOptional({ example: '221 Hearth Street, Portland, OR', nullable: true }) address: string | null;
  @ApiPropertyOptional({ example: '+1 503 555 0199', nullable: true }) phone: string | null;
  @ApiPropertyOptional({ example: 'hello@sarderskitchen.com', nullable: true }) email: string | null;
  @ApiProperty({ example: 'USD' }) currency: string;
  @ApiProperty({ example: '$' }) currencySymbol: string;
  @ApiProperty({ example: 8, description: 'Tax rate in percent' }) taxRate: number;
  @ApiProperty({ example: 10, description: 'Service charge in percent (DINE_IN only)' }) serviceChargeRate: number;
  @ApiProperty({ example: 1, description: 'Loyalty points per 1 currency unit spent' }) loyaltyRate: number;
  @ApiPropertyOptional({ example: 'Thank you for dining with us!', nullable: true }) receiptFooter: string | null;
  @ApiPropertyOptional({ example: 'http://localhost:4000/uploads/logo.png', nullable: true }) logo: string | null;
  @ApiProperty() updatedAt: Date;
}

const nullableString = (max = 255) => [IsOptional(), ValidateIf((_o: unknown, v: unknown) => v !== null), IsString(), MaxLength(max)];

function applyAll(decorators: PropertyDecorator[]): PropertyDecorator {
  return (target, key) => decorators.forEach((d) => d(target, key));
}

export class UpdateSettingsDto {
  @ApiPropertyOptional({ example: "Sarder's Kitchen" })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  restaurantName?: string;

  @ApiPropertyOptional({ example: 'Modern kitchen, timeless taste', nullable: true })
  @applyAll(nullableString(200))
  tagline?: string | null;

  @ApiPropertyOptional({ example: '221 Hearth Street, Portland, OR 97205', nullable: true })
  @applyAll(nullableString(300))
  address?: string | null;

  @ApiPropertyOptional({ example: '+1 503 555 0199', nullable: true })
  @applyAll(nullableString(30))
  phone?: string | null;

  @ApiPropertyOptional({ example: 'hello@sarderskitchen.com', nullable: true })
  @applyAll(nullableString(100))
  email?: string | null;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional({ example: '$' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(5)
  currencySymbol?: string;

  @ApiPropertyOptional({ example: 8, minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  taxRate?: number;

  @ApiPropertyOptional({ example: 10, minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  serviceChargeRate?: number;

  @ApiPropertyOptional({ example: 1, minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  loyaltyRate?: number;

  @ApiPropertyOptional({ example: 'Thank you for dining with us!', nullable: true })
  @applyAll(nullableString(300))
  receiptFooter?: string | null;

  @ApiPropertyOptional({ example: 'http://localhost:4000/uploads/logo.png', nullable: true })
  @applyAll(nullableString(500))
  logo?: string | null;
}
