import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { OrderStatus, TableStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateTableDto {
  @ApiProperty({ example: 'T17' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name: string;

  @ApiProperty({ example: 4, minimum: 1, maximum: 50 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  capacity: number;

  @ApiPropertyOptional({ example: 'Main Hall', default: 'Main Hall' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  area?: string;

  @ApiPropertyOptional({ example: 120, default: 0, description: 'Floor-plan X position' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  posX?: number;

  @ApiPropertyOptional({ example: 80, default: 0, description: 'Floor-plan Y position' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  posY?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateTableDto extends PartialType(CreateTableDto) {}

export class TableStatusDto {
  @ApiProperty({ enum: TableStatus, example: TableStatus.AVAILABLE })
  @IsEnum(TableStatus)
  status: TableStatus;
}

export class TableQueryDto {
  @ApiPropertyOptional({ example: 'Terrace' })
  @IsOptional()
  @IsString()
  area?: string;

  @ApiPropertyOptional({ enum: TableStatus })
  @IsOptional()
  @IsEnum(TableStatus)
  status?: TableStatus;
}

export class TableActiveOrder {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 1024 }) orderNumber: number;
  @ApiProperty({ example: 42.5 }) total: number;
  @ApiProperty({ enum: OrderStatus }) status: OrderStatus;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ example: 3, description: 'Total quantity of non-cancelled items' }) itemsCount: number;
}

export class TableEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'T1' }) name: string;
  @ApiProperty({ example: 4 }) capacity: number;
  @ApiProperty({ example: 'Main Hall' }) area: string;
  @ApiProperty({ enum: TableStatus }) status: TableStatus;
  @ApiProperty({ example: 0 }) posX: number;
  @ApiProperty({ example: 0 }) posY: number;
  @ApiProperty() isActive: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiPropertyOptional({ type: TableActiveOrder, nullable: true }) activeOrder: TableActiveOrder | null;
}
