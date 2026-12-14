import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderType, PaymentMethod, Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DateRangeQueryDto } from '../../common/dto/date-range.dto';
import { OrderEntity } from '../../orders/entities/order.entity';

export type SalesGroupBy = 'day' | 'week' | 'month';

export class SalesReportQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ enum: ['day', 'week', 'month'], default: 'day' })
  @IsOptional()
  @IsIn(['day', 'week', 'month'])
  groupBy?: SalesGroupBy = 'day';
}

export class TopItemsQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}

export class DashboardTopItemDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) menuItemId: string | null;
  @ApiProperty({ example: 'Signature Smash Burger' }) name: string;
  @ApiProperty({ example: 14 }) quantity: number;
  @ApiProperty({ example: 237.86 }) revenue: number;
}

export class HourlySalesPointDto {
  @ApiProperty({ example: 12, description: 'Hour of day (0..23)' }) hour: number;
  @ApiProperty({ example: 420.5 }) sales: number;
  @ApiProperty({ example: 11 }) orders: number;
}

export class DashboardReportDto {
  @ApiProperty({ example: 1842.5 }) todaySales: number;
  @ApiProperty({ example: 42 }) todayOrders: number;
  @ApiProperty({ example: 43.87 }) avgOrderValue: number;
  @ApiProperty({ example: 5 }) activeOrders: number;
  @ApiProperty({ example: 4 }) occupiedTables: number;
  @ApiProperty({ example: 16 }) totalTables: number;
  @ApiProperty({ example: 3 }) lowStockCount: number;
  @ApiProperty({ example: 4 }) pendingReservations: number;
  @ApiProperty({ example: 12.4, description: 'Percentage change vs yesterday' }) salesChange: number;
  @ApiProperty({ example: 8.1, description: 'Percentage change vs yesterday' }) ordersChange: number;
  @ApiProperty({ type: [OrderEntity] }) recentOrders: OrderEntity[];
  @ApiProperty({ type: [DashboardTopItemDto] }) topItems: DashboardTopItemDto[];
  @ApiProperty({ type: [HourlySalesPointDto] }) hourlySales: HourlySalesPointDto[];
}

export class SalesSummaryDto {
  @ApiProperty({ example: 12450 }) grossSales: number;
  @ApiProperty({ example: 12800.5 }) netSales: number;
  @ApiProperty({ example: 610.5 }) tax: number;
  @ApiProperty({ example: 260 }) discounts: number;
  @ApiProperty({ example: 0 }) serviceCharge: number;
  @ApiProperty({ example: 280 }) orders: number;
  @ApiProperty({ example: 45.72 }) avgOrderValue: number;
  @ApiProperty({ example: 3200 }) expenses: number;
  @ApiProperty({ example: 9600.5 }) profit: number;
}

export class SalesSeriesPointDto {
  @ApiProperty({ example: '2026-12-14' }) date: string;
  @ApiProperty({ example: 1450.25 }) sales: number;
  @ApiProperty({ example: 34 }) orders: number;
}

export class SalesReportDto {
  @ApiProperty({ type: SalesSummaryDto }) summary: SalesSummaryDto;
  @ApiProperty({ type: [SalesSeriesPointDto] }) series: SalesSeriesPointDto[];
}

export class TopItemReportDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) menuItemId: string | null;
  @ApiProperty({ example: 'Signature Smash Burger' }) name: string;
  @ApiProperty({ example: 'Burgers' }) category: string;
  @ApiProperty({ example: 84 }) quantity: number;
  @ApiProperty({ example: 1427.16 }) revenue: number;
}

export class CategoryReportDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) categoryId: string | null;
  @ApiProperty({ example: 'Burgers' }) name: string;
  @ApiPropertyOptional({ example: '#F97316', nullable: true }) color: string | null;
  @ApiProperty({ example: 142 }) quantity: number;
  @ApiProperty({ example: 2380.4 }) revenue: number;
}

export class PaymentMethodReportDto {
  @ApiProperty({ enum: PaymentMethod }) method: PaymentMethod;
  @ApiProperty({ example: 120 }) count: number;
  @ApiProperty({ example: 5420.75 }) amount: number;
}

export class StaffReportDto {
  @ApiProperty({ format: 'uuid' }) userId: string;
  @ApiProperty({ example: 'Casey Cashier' }) name: string;
  @ApiProperty({ enum: Role }) role: Role;
  @ApiProperty({ example: 95 }) orders: number;
  @ApiProperty({ example: 4210.5 }) sales: number;
}

export class OrderTypeReportDto {
  @ApiProperty({ enum: OrderType }) type: OrderType;
  @ApiProperty({ example: 160 }) count: number;
  @ApiProperty({ example: 7820.2 }) amount: number;
}
