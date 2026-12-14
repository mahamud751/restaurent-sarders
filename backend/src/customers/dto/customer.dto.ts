import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { OrderStatus, OrderType, PaymentStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsInt, IsOptional, IsString, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

const emptyToNull = () => Transform(({ value }) => (value === '' ? null : typeof value === 'string' ? value.trim() : value));

export class CreateCustomerDto {
  @ApiProperty({ example: 'Olivia Bennett' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ example: '+1 503 555 0123', description: 'Unique', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiPropertyOptional({ example: 'olivia@example.com', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsEmail()
  email?: string | null;

  @ApiPropertyOptional({ example: '12 Elm St, Portland', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @ApiPropertyOptional({ example: 'Allergic to peanuts', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {
  @ApiPropertyOptional({ example: 120, description: 'Mgmt only' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  loyaltyPoints?: number;
}

export class CustomerQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'olivia', description: 'Search name, phone or email' })
  @IsOptional()
  @IsString()
  search?: string;
}

export class CustomerEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Olivia Bennett' }) name: string;
  @ApiPropertyOptional({ nullable: true }) phone: string | null;
  @ApiPropertyOptional({ nullable: true }) email: string | null;
  @ApiPropertyOptional({ nullable: true }) address: string | null;
  @ApiPropertyOptional({ nullable: true }) notes: string | null;
  @ApiProperty({ example: 320 }) loyaltyPoints: number;
  @ApiProperty({ example: 845.2 }) totalSpent: number;
  @ApiProperty({ example: 12 }) visits: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class CustomerOrderSummary {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 1024 }) orderNumber: number;
  @ApiProperty({ enum: OrderType }) type: OrderType;
  @ApiProperty({ enum: OrderStatus }) status: OrderStatus;
  @ApiProperty({ enum: PaymentStatus }) paymentStatus: PaymentStatus;
  @ApiProperty({ example: 42.5 }) total: number;
  @ApiProperty() createdAt: Date;
}

export class CustomerDetailEntity extends CustomerEntity {
  @ApiProperty({ type: [CustomerOrderSummary] }) orders: CustomerOrderSummary[];
}
