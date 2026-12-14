import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsISO8601, IsNumber, IsOptional, IsPositive, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class CreateExpenseDto {
  @ApiProperty({ example: 'Weekly produce delivery' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title: string;

  @ApiProperty({ example: 'Supplies' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  category: string;

  @ApiProperty({ example: 420.75 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @ApiPropertyOptional({ example: '2026-12-10T00:00:00.000Z', description: 'Defaults to now' })
  @IsOptional()
  @IsISO8601()
  date?: string;

  @ApiPropertyOptional({ example: 'Invoice #4821', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {}

export class ExpenseQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ example: 'Supplies' })
  @IsOptional()
  @IsString()
  category?: string;
}

class ExpenseUser {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Morgan Manager' }) name: string;
}

export class ExpenseEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Weekly produce delivery' }) title: string;
  @ApiProperty({ example: 'Supplies' }) category: string;
  @ApiProperty({ example: 420.75 }) amount: number;
  @ApiProperty() date: Date;
  @ApiPropertyOptional({ nullable: true }) note: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) userId: string | null;
  @ApiProperty() createdAt: Date;
  @ApiPropertyOptional({ type: ExpenseUser, nullable: true }) user: ExpenseUser | null;
}
