import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderItemStatus, OrderStatus, Prisma, TableStatus } from '@prisma/client';
import { PrismaService, PrismaTx } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { RealtimeEvents, RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateTableDto, TableQueryDto, UpdateTableDto } from './dto/table.dto';

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.SERVED,
];

const TABLE_INCLUDE = {
  orders: {
    where: { status: { notIn: [OrderStatus.COMPLETED, OrderStatus.CANCELLED] } },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: {
      id: true,
      orderNumber: true,
      total: true,
      status: true,
      createdAt: true,
      items: { select: { quantity: true, status: true } },
    },
  },
} satisfies Prisma.DiningTableInclude;

type TableWithOrders = Prisma.DiningTableGetPayload<{ include: typeof TABLE_INCLUDE }>;

@Injectable()
export class TablesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private shape(table: TableWithOrders) {
    const { orders, ...rest } = table;
    const o = orders[0];
    return {
      ...rest,
      activeOrder: o
        ? {
            id: o.id,
            orderNumber: o.orderNumber,
            total: o.total,
            status: o.status,
            createdAt: o.createdAt,
            itemsCount: o.items
              .filter((i) => i.status !== OrderItemStatus.CANCELLED)
              .reduce((sum, i) => sum + i.quantity, 0),
          }
        : null,
    };
  }

  async findAll(q: TableQueryDto) {
    const tables = await this.prisma.diningTable.findMany({
      where: {
        ...(q.area ? { area: { equals: q.area, mode: 'insensitive' } } : {}),
        ...(q.status ? { status: q.status } : {}),
      },
      include: TABLE_INCLUDE,
    });
    return tables
      .sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((t) => this.shape(t));
  }

  async areas(): Promise<string[]> {
    const rows = await this.prisma.diningTable.findMany({ distinct: ['area'], select: { area: true }, orderBy: { area: 'asc' } });
    return rows.map((r) => r.area);
  }

  async findOne(id: string) {
    const table = await this.prisma.diningTable.findUnique({ where: { id }, include: TABLE_INCLUDE });
    if (!table) throw new NotFoundException('Table not found');
    return this.shape(table);
  }

  async create(dto: CreateTableDto, userId: string) {
    const table = await this.prisma.diningTable.create({ data: dto, include: TABLE_INCLUDE });
    await this.activity.log(userId, 'TABLE_CREATED', 'DiningTable', table.id, { name: table.name });
    const shaped = this.shape(table);
    this.realtime.emit(RealtimeEvents.TABLE_UPDATED, shaped);
    return shaped;
  }

  async update(id: string, dto: UpdateTableDto, userId: string) {
    await this.findOne(id);
    const table = await this.prisma.diningTable.update({ where: { id }, data: dto, include: TABLE_INCLUDE });
    await this.activity.log(userId, 'TABLE_UPDATED', 'DiningTable', id, dto);
    const shaped = this.shape(table);
    this.realtime.emit(RealtimeEvents.TABLE_UPDATED, shaped);
    return shaped;
  }

  async setStatus(id: string, status: TableStatus, userId: string) {
    const before = await this.findOne(id);
    const table = await this.prisma.diningTable.update({ where: { id }, data: { status }, include: TABLE_INCLUDE });
    await this.activity.log(userId, 'TABLE_STATUS_CHANGED', 'DiningTable', id, {
      name: table.name,
      from: before.status,
      to: status,
    });
    const shaped = this.shape(table);
    this.realtime.emit(RealtimeEvents.TABLE_UPDATED, shaped);
    return shaped;
  }

  async remove(id: string, userId: string) {
    const table = await this.findOne(id);
    if (table.activeOrder) throw new ConflictException('Table has an active order and cannot be deleted');
    await this.prisma.diningTable.delete({ where: { id } });
    await this.activity.log(userId, 'TABLE_DELETED', 'DiningTable', id, { name: table.name });
    return { success: true, message: 'Table deleted' };
  }

  // ---- helpers used by other modules ------------------------------------------------

  /** Sets table status inside a transaction (no event emitted). */
  async setStatusTx(tx: PrismaTx, tableId: string, status: TableStatus): Promise<void> {
    await tx.diningTable.update({ where: { id: tableId }, data: { status } });
  }

  /** Whether a table has active orders other than `excludeOrderId`. */
  async hasOtherActiveOrders(tx: PrismaTx, tableId: string, excludeOrderId?: string): Promise<boolean> {
    const count = await tx.order.count({
      where: {
        tableId,
        status: { in: ACTIVE_ORDER_STATUSES },
        ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
      },
    });
    return count > 0;
  }

  /** Emits `table:updated` for the given table ids (fresh data incl. activeOrder). */
  async emitTables(...ids: (string | null | undefined)[]): Promise<void> {
    const unique = [...new Set(ids.filter((x): x is string => !!x))];
    for (const id of unique) {
      const table = await this.prisma.diningTable.findUnique({ where: { id }, include: TABLE_INCLUDE });
      if (table) this.realtime.emit(RealtimeEvents.TABLE_UPDATED, this.shape(table));
    }
  }
}
