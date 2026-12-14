import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DiscountType,
  OrderItemStatus,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  Role,
} from '@prisma/client';

export const ORDER_INCLUDE = {
  table: { select: { id: true, name: true } },
  customer: { select: { id: true, name: true, phone: true } },
  user: { select: { id: true, name: true, role: true } },
  discount: { select: { id: true, code: true, type: true, value: true } },
  items: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'asc' }, include: { receivedBy: { select: { id: true, name: true } } } },
} satisfies Prisma.OrderInclude;

export type FullOrder = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

class Ref {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'T1' }) name: string;
}

class CustomerRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Olivia Bennett' }) name: string;
  @ApiPropertyOptional({ example: '+1 503 555 0123', nullable: true }) phone: string | null;
}

class OrderUserRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Casey Cashier' }) name: string;
  @ApiProperty({ enum: Role }) role: Role;
}

class OrderDiscountRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'WELCOME10' }) code: string;
  @ApiProperty({ enum: DiscountType }) type: DiscountType;
  @ApiProperty({ example: 10 }) value: number;
}

export class OrderItemAddon {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Cheese' }) name: string;
  @ApiProperty({ example: 1 }) price: number;
}

export class OrderItemEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) menuItemId: string | null;
  @ApiProperty({ example: 'Burger' }) name: string;
  @ApiProperty({ example: 10, description: 'Unit price incl. addons' }) price: number;
  @ApiProperty({ example: 2 }) quantity: number;
  @ApiProperty({ type: [OrderItemAddon] }) addons: OrderItemAddon[];
  @ApiPropertyOptional({ nullable: true }) notes: string | null;
  @ApiProperty({ enum: OrderItemStatus }) status: OrderItemStatus;
  @ApiProperty({ example: 20 }) total: number;
  @ApiProperty() createdAt: Date;
}

class PaymentReceiver {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Casey Cashier' }) name: string;
}

export class PaymentEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty({ example: 21 }) amount: number;
  @ApiProperty({ example: 25 }) tendered: number;
  @ApiProperty({ example: 4 }) change: number;
  @ApiProperty({ enum: PaymentMethod }) method: PaymentMethod;
  @ApiPropertyOptional({ nullable: true }) reference: string | null;
  @ApiProperty({ format: 'uuid' }) receivedById: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: PaymentReceiver }) receivedBy: PaymentReceiver;
}

export class OrderEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 1024 }) orderNumber: number;
  @ApiProperty({ enum: OrderType }) type: OrderType;
  @ApiProperty({ enum: OrderStatus }) status: OrderStatus;
  @ApiProperty({ enum: PaymentStatus }) paymentStatus: PaymentStatus;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) tableId: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) customerId: string | null;
  @ApiProperty({ format: 'uuid' }) userId: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) discountId: string | null;
  @ApiProperty({ example: 2 }) guests: number;
  @ApiProperty({ example: 20 }) subtotal: number;
  @ApiProperty({ example: 0 }) discountAmount: number;
  @ApiProperty({ example: 0 }) serviceCharge: number;
  @ApiProperty({ example: 1 }) taxAmount: number;
  @ApiProperty({ example: 21 }) total: number;
  @ApiProperty({ example: 0 }) paidAmount: number;
  @ApiPropertyOptional({ nullable: true }) notes: string | null;
  @ApiPropertyOptional({ nullable: true }) deliveryAddress: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiPropertyOptional({ nullable: true }) completedAt: Date | null;
  @ApiPropertyOptional({ type: Ref, nullable: true }) table: Ref | null;
  @ApiPropertyOptional({ type: CustomerRef, nullable: true }) customer: CustomerRef | null;
  @ApiProperty({ type: OrderUserRef }) user: OrderUserRef;
  @ApiPropertyOptional({ type: OrderDiscountRef, nullable: true }) discount: OrderDiscountRef | null;
  @ApiProperty({ type: [OrderItemEntity] }) items: OrderItemEntity[];
  @ApiProperty({ type: [PaymentEntity] }) payments: PaymentEntity[];
}
