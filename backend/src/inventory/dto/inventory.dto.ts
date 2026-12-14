import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { StockMovementType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { ToBoolean } from '../../common/dto/pagination.dto';

export class CreateInventoryItemDto {
  @ApiProperty({ example: 'Beef patties' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'kg', description: 'Unit of measure (kg, g, l, ml, pcs, ...)' })
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  unit: string;

  @ApiPropertyOptional({ example: 25, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional({ example: 5, default: 0, description: 'Low-stock threshold' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  minQuantity?: number;

  @ApiPropertyOptional({ example: 12.5, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costPerUnit?: number;

  @ApiPropertyOptional({ example: 'Pacific Meats Co.', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(100)
  supplier?: string | null;
}

export class UpdateInventoryItemDto extends PartialType(CreateInventoryItemDto) {}

export class StockMovementDto {
  @ApiProperty({ enum: StockMovementType, example: StockMovementType.IN, description: 'IN adds, OUT/WASTE subtract, ADJUSTMENT sets absolute quantity' })
  @IsEnum(StockMovementType)
  type: StockMovementType;

  @ApiProperty({ example: 10 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  quantity: number;

  @ApiPropertyOptional({ example: 'Weekly delivery' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class InventoryQueryDto {
  @ApiPropertyOptional({ example: 'beef' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: true, description: 'Only items at or below min quantity' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  lowStock?: boolean;
}

export class InventoryItemEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Beef patties' }) name: string;
  @ApiProperty({ example: 'kg' }) unit: string;
  @ApiProperty({ example: 25 }) quantity: number;
  @ApiProperty({ example: 5 }) minQuantity: number;
  @ApiProperty({ example: 12.5 }) costPerUnit: number;
  @ApiPropertyOptional({ nullable: true }) supplier: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ example: false, description: 'quantity <= minQuantity' }) isLowStock: boolean;
}

class MovementUser {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Morgan Manager' }) name: string;
}

export class StockMovementEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) inventoryItemId: string;
  @ApiProperty({ enum: StockMovementType }) type: StockMovementType;
  @ApiProperty({ example: 10 }) quantity: number;
  @ApiPropertyOptional({ nullable: true }) note: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) userId: string | null;
  @ApiProperty() createdAt: Date;
  @ApiPropertyOptional({ type: MovementUser, nullable: true }) user: MovementUser | null;
}

export class InventoryItemDetailEntity extends InventoryItemEntity {
  @ApiProperty({ type: [StockMovementEntity] }) movements: StockMovementEntity[];
}
