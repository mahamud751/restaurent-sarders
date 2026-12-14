import { Injectable } from '@nestjs/common';
import {
  OrderItemStatus,
  OrderStatus,
  PaymentStatus,
  Prisma,
  ReservationStatus,
  TableStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DateRangeQueryDto } from '../common/dto/date-range.dto';
import { endOfDay, resolveRange, startOfDay } from '../common/utils/dates';
import { num, round1, round2 } from '../common/utils/money';
import { ACTIVE_ORDER_STATUSES } from '../tables/tables.service';
import { ORDER_INCLUDE } from '../orders/entities/order.entity';
import { SalesGroupBy, SalesReportQueryDto, TopItemsQueryDto } from './dto/reports.dto';

function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function bucketDate(date: Date, groupBy: SalesGroupBy): string {
  const d = new Date(date);
  if (groupBy === 'month') {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }
  if (groupBy === 'week') {
    const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return formatYmd(d);
  }
  return formatYmd(d);
}

function pctChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return round1(((current - previous) / previous) * 100);
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private defaultRange(q: DateRangeQueryDto): { from: Date; to: Date } {
    const now = new Date();
    const { from, to } = resolveRange(q.from, q.to, { from: startOfDay(now), to: now });
    return { from: from ?? startOfDay(now), to: to ?? now };
  }

  private paidOrderWhere(from: Date, to: Date): Prisma.OrderWhereInput {
    return {
      paymentStatus: PaymentStatus.PAID,
      status: { not: OrderStatus.CANCELLED },
      createdAt: { gte: from, lte: to },
    };
  }

  async dashboard(q: DateRangeQueryDto) {
    const { from, to } = this.defaultRange(q);

    // Previous comparison period (yesterday full day by default, or equal duration before `from`)
    const yesterdayBase = new Date(from);
    yesterdayBase.setDate(yesterdayBase.getDate() - 1);
    const prevFrom = startOfDay(yesterdayBase);
    const prevTo = endOfDay(yesterdayBase);

    const [
      todayPaidOrders,
      prevAgg,
      activeOrders,
      occupiedTables,
      totalTables,
      inventoryItems,
      pendingReservations,
      recentOrders,
      topItemRows,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: this.paidOrderWhere(from, to),
        select: { total: true, createdAt: true },
      }),
      this.prisma.order.aggregate({
        where: this.paidOrderWhere(prevFrom, prevTo),
        _sum: { total: true },
        _count: { _all: true },
      }),
      this.prisma.order.count({
        where: { status: { in: ACTIVE_ORDER_STATUSES } },
      }),
      this.prisma.diningTable.count({
        where: { isActive: true, status: TableStatus.OCCUPIED },
      }),
      this.prisma.diningTable.count({
        where: { isActive: true },
      }),
      this.prisma.inventoryItem.findMany({
        select: { quantity: true, minQuantity: true },
      }),
      this.prisma.reservation.count({
        where: { status: ReservationStatus.PENDING },
      }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: ORDER_INCLUDE,
      }),
      this.prisma.orderItem.findMany({
        where: {
          status: { not: OrderItemStatus.CANCELLED },
          order: this.paidOrderWhere(from, to),
        },
        select: { menuItemId: true, name: true, quantity: true, total: true },
      }),
    ]);

    const todaySales = round2(todayPaidOrders.reduce((acc, o) => acc + num(o.total), 0));
    const todayOrders = todayPaidOrders.length;
    const avgOrderValue = todayOrders > 0 ? round2(todaySales / todayOrders) : 0;

    const prevSales = num(prevAgg._sum.total);
    const prevOrders = prevAgg._count._all;

    const lowStockCount = inventoryItems.filter((i) => num(i.quantity) <= num(i.minQuantity)).length;

    // Hourly sales 0..23
    const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, sales: 0, orders: 0 }));
    for (const o of todayPaidOrders) {
      const h = o.createdAt.getHours();
      hourly[h].sales = round2(hourly[h].sales + num(o.total));
      hourly[h].orders += 1;
    }

    // Top 5 items
    const itemMap = new Map<string, { menuItemId: string | null; name: string; quantity: number; revenue: number }>();
    for (const row of topItemRows) {
      const key = row.menuItemId ?? `name:${row.name}`;
      const existing = itemMap.get(key) ?? {
        menuItemId: row.menuItemId,
        name: row.name,
        quantity: 0,
        revenue: 0,
      };
      existing.quantity += row.quantity;
      existing.revenue = round2(existing.revenue + num(row.total));
      itemMap.set(key, existing);
    }
    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
      .slice(0, 5);

    return {
      todaySales,
      todayOrders,
      avgOrderValue,
      activeOrders,
      occupiedTables,
      totalTables,
      lowStockCount,
      pendingReservations,
      salesChange: pctChange(todaySales, prevSales),
      ordersChange: pctChange(todayOrders, prevOrders),
      recentOrders,
      topItems,
      hourlySales: hourly,
    };
  }

  async sales(q: SalesReportQueryDto) {
    const { from, to } = this.defaultRange(q);
    const groupBy: SalesGroupBy = q.groupBy ?? 'day';

    const [orders, expenseAgg] = await Promise.all([
      this.prisma.order.findMany({
        where: this.paidOrderWhere(from, to),
        select: {
          subtotal: true,
          discountAmount: true,
          serviceCharge: true,
          taxAmount: true,
          total: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.expense.aggregate({
        where: { date: { gte: from, lte: to } },
        _sum: { amount: true },
      }),
    ]);

    let grossSales = 0;
    let netSales = 0;
    let tax = 0;
    let discounts = 0;
    let serviceCharge = 0;

    const seriesMap = new Map<string, { date: string; sales: number; orders: number }>();

    for (const o of orders) {
      const sub = num(o.subtotal);
      const disc = num(o.discountAmount);
      const svc = num(o.serviceCharge);
      const tx = num(o.taxAmount);
      const tot = num(o.total);

      grossSales += sub;
      discounts += disc;
      serviceCharge += svc;
      tax += tx;
      netSales += tot;

      const key = bucketDate(o.createdAt, groupBy);
      const point = seriesMap.get(key) ?? { date: key, sales: 0, orders: 0 };
      point.sales = round2(point.sales + tot);
      point.orders += 1;
      seriesMap.set(key, point);
    }

    const count = orders.length;
    const expenses = round2(num(expenseAgg._sum.amount));
    const roundedNet = round2(netSales);

    return {
      summary: {
        grossSales: round2(grossSales),
        netSales: roundedNet,
        tax: round2(tax),
        discounts: round2(discounts),
        serviceCharge: round2(serviceCharge),
        orders: count,
        avgOrderValue: count > 0 ? round2(roundedNet / count) : 0,
        expenses,
        profit: round2(roundedNet - expenses),
      },
      series: Array.from(seriesMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    };
  }

  async topItems(q: TopItemsQueryDto) {
    const { from, to } = this.defaultRange(q);
    const limit = q.limit ?? 10;

    const rows = await this.prisma.orderItem.findMany({
      where: {
        status: { not: OrderItemStatus.CANCELLED },
        order: this.paidOrderWhere(from, to),
      },
      select: {
        menuItemId: true,
        name: true,
        quantity: true,
        total: true,
        menuItem: {
          select: {
            category: { select: { name: true } },
          },
        },
      },
    });

    const map = new Map<
      string,
      { menuItemId: string | null; name: string; category: string; quantity: number; revenue: number }
    >();

    for (const row of rows) {
      const key = row.menuItemId ?? `name:${row.name}`;
      const existing = map.get(key) ?? {
        menuItemId: row.menuItemId,
        name: row.name,
        category: row.menuItem?.category?.name ?? 'Uncategorized',
        quantity: 0,
        revenue: 0,
      };
      existing.quantity += row.quantity;
      existing.revenue = round2(existing.revenue + num(row.total));
      map.set(key, existing);
    }

    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
      .slice(0, limit);
  }

  async categories(q: DateRangeQueryDto) {
    const { from, to } = this.defaultRange(q);

    const rows = await this.prisma.orderItem.findMany({
      where: {
        status: { not: OrderItemStatus.CANCELLED },
        order: this.paidOrderWhere(from, to),
      },
      select: {
        quantity: true,
        total: true,
        menuItem: {
          select: {
            category: { select: { id: true, name: true, color: true } },
          },
        },
      },
    });

    const map = new Map<
      string,
      { categoryId: string | null; name: string; color: string | null; quantity: number; revenue: number }
    >();

    for (const row of rows) {
      const cat = row.menuItem?.category;
      const key = cat?.id ?? 'uncategorized';
      const existing = map.get(key) ?? {
        categoryId: cat?.id ?? null,
        name: cat?.name ?? 'Uncategorized',
        color: cat?.color ?? null,
        quantity: 0,
        revenue: 0,
      };
      existing.quantity += row.quantity;
      existing.revenue = round2(existing.revenue + num(row.total));
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity);
  }

  async paymentMethods(q: DateRangeQueryDto) {
    const { from, to } = this.defaultRange(q);

    const grouped = await this.prisma.payment.groupBy({
      by: ['method'],
      where: {
        order: this.paidOrderWhere(from, to),
      },
      _count: { _all: true },
      _sum: { amount: true },
    });

    return grouped
      .map((g) => ({
        method: g.method,
        count: g._count._all,
        amount: round2(num(g._sum.amount)),
      }))
      .sort((a, b) => b.amount - a.amount);
  }

  async staff(q: DateRangeQueryDto) {
    const { from, to } = this.defaultRange(q);

    const orders = await this.prisma.order.findMany({
      where: this.paidOrderWhere(from, to),
      select: {
        userId: true,
        total: true,
        user: { select: { id: true, name: true, role: true } },
      },
    });

    const map = new Map<string, { userId: string; name: string; role: string; orders: number; sales: number }>();

    for (const o of orders) {
      const existing = map.get(o.userId) ?? {
        userId: o.user.id,
        name: o.user.name,
        role: o.user.role,
        orders: 0,
        sales: 0,
      };
      existing.orders += 1;
      existing.sales = round2(existing.sales + num(o.total));
      map.set(o.userId, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.sales - a.sales || b.orders - a.orders);
  }

  async orderTypes(q: DateRangeQueryDto) {
    const { from, to } = this.defaultRange(q);

    const grouped = await this.prisma.order.groupBy({
      by: ['type'],
      where: this.paidOrderWhere(from, to),
      _count: { _all: true },
      _sum: { total: true },
    });

    return grouped
      .map((g) => ({
        type: g.type,
        count: g._count._all,
        amount: round2(num(g._sum.total)),
      }))
      .sort((a, b) => b.amount - a.amount);
  }
}
