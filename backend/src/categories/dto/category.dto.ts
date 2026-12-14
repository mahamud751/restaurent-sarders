import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { ToBoolean } from '../../common/dto/pagination.dto';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Burgers' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @ApiPropertyOptional({ example: '🍔', description: 'Emoji or icon name', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(40)
  icon?: string | null;

  @ApiPropertyOptional({ example: '#F97316', description: 'Hex color', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Matches(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, { message: 'color must be a hex color like #F97316' })
  color?: string | null;

  @ApiPropertyOptional({ example: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  image?: string | null;

  @ApiPropertyOptional({ example: 2, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

export class CategoryQueryDto {
  @ApiPropertyOptional({ example: false, description: 'Include inactive categories' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  includeInactive?: boolean;
}

export class CategoryCount {
  @ApiProperty({ example: 6 }) items: number;
}

export class CategoryEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Burgers' }) name: string;
  @ApiPropertyOptional({ example: '🍔', nullable: true }) icon: string | null;
  @ApiPropertyOptional({ example: '#F97316', nullable: true }) color: string | null;
  @ApiPropertyOptional({ nullable: true }) image: string | null;
  @ApiProperty({ example: 2 }) sortOrder: number;
  @ApiProperty({ example: true }) isActive: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: CategoryCount }) _count: CategoryCount;
}
