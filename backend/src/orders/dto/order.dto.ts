import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OrderItemStatus,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

const emptyToNull = () => Transform(({ value }) => (value === '' ? null : value));

export class OrderItemInputDto {
  @ApiProperty({ format: 'uuid', description: 'Menu item id' })
  @IsUUID()
  menuItemId: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 999 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999)
  quantity: number;

  @ApiPropertyOptional({ example: 'No onion' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid', description: 'Selected addon ids (must belong to the menu item)' })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  addonIds?: string[];
}

export class PaymentInputDto {
  @ApiProperty({ example: 25.5, description: 'Amount applied to the order' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.CASH })
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @ApiPropertyOptional({ example: 30, description: 'Cash handed over (defaults to amount). change = max(tendered − amount, 0)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  tendered?: number;

  @ApiPropertyOptional({ example: 'VISA ****4242' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;
}

export class CreateOrderDto {
  @ApiProperty({ enum: OrderType, example: OrderType.DINE_IN })
  @IsEnum(OrderType)
  type: OrderType;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  tableId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  customerId?: string | null;

  @ApiPropertyOptional({ example: 2, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  guests?: number;

  @ApiPropertyOptional({ example: 'Birthday – bring candle with dessert' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ example: '12 Elm St, Portland' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  deliveryAddress?: string;

  @ApiPropertyOptional({ example: 'WELCOME10', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(30)
  discountCode?: string | null;

  @ApiProperty({ type: [OrderItemInputDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'An order needs at least one item' })
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items: OrderItemInputDto[];

  @ApiPropertyOptional({ type: PaymentInputDto, description: 'Optional pay-now payment' })
  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentInputDto)
  payment?: PaymentInputDto;
}

export class UpdateOrderDto {
  @ApiPropertyOptional({ example: 'Window seat', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  guests?: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  customerId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Move order to another table (or null)' })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  tableId?: string | null;

  @ApiPropertyOptional({ example: 'FLAT5', nullable: true, description: 'Apply a code, or null to remove the discount' })
  @emptyToNull()
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(30)
  discountCode?: string | null;

  @ApiPropertyOptional({ example: '12 Elm St, Portland', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(500)
  deliveryAddress?: string | null;
}

export class AddOrderItemsDto {
  @ApiProperty({ type: [OrderItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items: OrderItemInputDto[];
}

export class UpdateOrderItemDto {
  @ApiPropertyOptional({ example: 3, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999)
  quantity?: number;

  @ApiPropertyOptional({ example: 'Well done', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(300)
  notes?: string | null;

  @ApiPropertyOptional({ enum: OrderItemStatus })
  @IsOptional()
  @IsEnum(OrderItemStatus)
  status?: OrderItemStatus;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PREPARING })
  @IsEnum(OrderStatus)
  status: OrderStatus;
}

export class CancelOrderDto {
  @ApiPropertyOptional({ example: 'Customer left' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class RefundOrderDto {
  @ApiPropertyOptional({ example: 'Food was cold' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class OrderQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'PENDING,PREPARING', description: 'One status or comma-separated list' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ enum: OrderType })
  @IsOptional()
  @IsEnum(OrderType)
  type?: OrderType;

  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tableId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Staff member who created the order' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ example: '2026-12-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-14T23:59:59.999Z' })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ example: '1024', description: 'Order number or customer name' })
  @IsOptional()
  @IsString()
  search?: string;
}
