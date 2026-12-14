import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ToBoolean } from '../../common/dto/pagination.dto';

export class AddonInputDto {
  @ApiProperty({ example: 'Extra cheese' })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @ApiProperty({ example: 1.5, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;
}

export class CreateMenuItemDto {
  @ApiProperty({ example: 'Classic Smash Burger' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'Two smashed beef patties, american cheese, pickles, house sauce', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiProperty({ example: 14.5, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 4.2, minimum: 0, description: 'Cost of goods (for profit reports)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  cost?: number;

  @ApiPropertyOptional({ example: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  image?: string | null;

  @ApiPropertyOptional({ example: 'BRG-001', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(40)
  sku?: string | null;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isVeg?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isSpicy?: boolean;

  @ApiPropertyOptional({ example: 12, default: 10, description: 'Minutes' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(240)
  preparationTime?: number;

  @ApiPropertyOptional({ type: [AddonInputDto], description: 'On update, replaces all existing addons' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AddonInputDto)
  addons?: AddonInputDto[];
}

export class UpdateMenuItemDto extends PartialType(CreateMenuItemDto) {}

export class AvailabilityDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  isAvailable: boolean;
}

export class MenuItemQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'burger', description: 'Search name, description or SKU' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: true, description: 'Filter by availability' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  available?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Filter featured items' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  featured?: boolean;
}

export class MenuAddonEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Extra cheese' }) name: string;
  @ApiProperty({ example: 1.5 }) price: number;
  @ApiProperty({ format: 'uuid' }) menuItemId: string;
}

export class MenuItemCategoryRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Burgers' }) name: string;
  @ApiPropertyOptional({ example: '#F97316', nullable: true }) color: string | null;
  @ApiPropertyOptional({ example: '🍔', nullable: true }) icon: string | null;
}

export class MenuItemEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Classic Smash Burger' }) name: string;
  @ApiPropertyOptional({ nullable: true }) description: string | null;
  @ApiProperty({ example: 14.5 }) price: number;
  @ApiProperty({ example: 4.2 }) cost: number;
  @ApiPropertyOptional({ nullable: true }) image: string | null;
  @ApiPropertyOptional({ example: 'BRG-001', nullable: true }) sku: string | null;
  @ApiProperty({ format: 'uuid' }) categoryId: string;
  @ApiProperty() isAvailable: boolean;
  @ApiProperty() isFeatured: boolean;
  @ApiProperty() isVeg: boolean;
  @ApiProperty() isSpicy: boolean;
  @ApiProperty({ example: 12 }) preparationTime: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: MenuItemCategoryRef }) category: MenuItemCategoryRef;
  @ApiProperty({ type: [MenuAddonEntity] }) addons: MenuAddonEntity[];
}
