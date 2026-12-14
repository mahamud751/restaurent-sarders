import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DiscountType,
  OrderItemStatus,
  OrderStatus,
  OrderType,
  PaymentStatus,
  Prisma,
  Role,
  TableStatus,
} from '@prisma/client';
import { PrismaService, PrismaTx } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { RealtimeEvents, RealtimeGateway } from '../realtime/realtime.gateway';
import { SettingsService } from '../settings/settings.service';
import { DiscountsService } from '../discounts/discounts.service';
import { evaluateDiscount } from '../discounts/discount.utils';
import { TablesService, ACTIVE_ORDER_STATUSES } from '../tables/tables.service';
import { paginated, paginationArgs } from '../common/dto/pagination.dto';
import { AuthUser } from '../common/types';
import { resolveRange } from '../common/utils/dates';
import { num, round2 } from '../common/utils/money';
import { calculateTotals } from './order-calculator';
import {
  AddOrderItemsDto,
  CancelOrderDto,
  CreateOrderDto,
  OrderItemInputDto,
  OrderQueryDto,
  PaymentInputDto,
  RefundOrderDto,
  UpdateOrderDto,
  UpdateOrderItemDto,
} from './dto/order.dto';
import { FullOrder, ORDER_INCLUDE } from './entities/order.entity';

const KITCHEN_STATUSES: OrderStatus[] = [OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY];
const ITEM_STATUS_CASCADE: OrderStatus[] = [OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.SERVED];
const CANCEL_ROLES: Role[] = [Role.ADMIN, Role.MANAGER, Role.CASHIER];
const EPS = 0.001;

interface ItemAddonSnapshot {
  id: string;
  name: string;
  price: number;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly discounts: DiscountsService,
    private readonly tables: TablesService,
    private readonly activity: ActivityLogsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ─────────────────────────────────────────────────────────────── queries ──

  async findAll(q: OrderQueryDto) {
    const { skip, take, page, limit } = paginationArgs(q);
    const range = resolveRange(q.from, q.to);
    const statuses = this.parseStatuses(q.status);
    const where: Prisma.OrderWhereInput = {
      ...(statuses ? { status: { in: statuses } } : {}),
      ...(q.type ? { type: q.type } : {}),
      ...(q.paymentStatus ? { paymentStatus: q.paymentStatus } : {}),
      ...(q.tableId ? { tableId: q.tableId } : {}),
      ...(q.customerId ? { customerId: q.customerId } : {}),
      ...(q.userId ? { userId: q.userId } : {}),
      ...(range.from || range.to
        ? { createdAt: { ...(range.from ? { gte: range.from } : {}), ...(range.to ? { lte: range.to } : {}) } }
        : {}),
    };
    const search = q.search?.trim().replace(/^#/, '');
    if (search) {
      const or: Prisma.OrderWhereInput[] = [
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { table: { name: { equals: search, mode: 'insensitive' } } },
      ];
      if (/^\d{1,9}$/.test(search)) or.push({ orderNumber: Number(search) });
      where.OR = or;
    }
    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: ORDER_INCLUDE }),
      this.prisma.order.count({ where }),
    ]);
    return paginated(data, total, page, limit);
  }

  findActive() {
    return this.prisma.order.findMany({
      where: { status: { in: ACTIVE_ORDER_STATUSES } },
      orderBy: { createdAt: 'desc' },
      include: ORDER_INCLUDE,
    });
  }

  findKitchen() {
    return this.prisma.order.findMany({
      where: { status: { in: KITCHEN_STATUSES } },
      orderBy: { createdAt: 'asc' },
      include: ORDER_INCLUDE,
    });
  }

  async findOne(id: string): Promise<FullOrder> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  // ─────────────────────────────────────────────────────────────── create ──

  async create(dto: CreateOrderDto, user: AuthUser): Promise<FullOrder> {
    if (dto.tableId && dto.type !== OrderType.DINE_IN) {
      throw new BadRequestException('tableId is only allowed for DINE_IN orders');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      if (dto.tableId) {
        const table = await tx.diningTable.findUnique({ where: { id: dto.tableId } });
        if (!table) throw new BadRequestException('Table not found');
        if (!table.isActive) throw new BadRequestException(`Table ${table.name} is not active`);
      }
      let deliveryAddress = dto.deliveryAddress ?? null;
      if (dto.customerId) {
        const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
        if (!customer) throw new BadRequestException('Customer not found');
        if (dto.type === OrderType.DELIVERY && !deliveryAddress) deliveryAddress = customer.address;
      }

      const items = await this.buildItems(tx, dto.items);
      const settings = await this.settings.get(tx);
      const preSubtotal = calculateTotals({
        items,
        type: dto.type,
        taxRate: 0,
        serviceChargeRate: 0,
      }).subtotal;

      let discount: { id: string; type: DiscountType; value: number } | null = null;
      if (dto.discountCode) {
        const d = await this.discounts.findByCode(dto.discountCode, tx);
        if (!d) throw new BadRequestException('Invalid discount code');
        const ev = evaluateDiscount(d, preSubtotal);
        if (!ev.valid) throw new BadRequestException(ev.message);
        discount = { id: d.id, type: d.type, value: num(d.value) };
      }

      const totals = calculateTotals({
        items,
        type: dto.type,
        taxRate: num(settings.taxRate),
        serviceChargeRate: num(settings.serviceChargeRate),
        discount,
      });

      const created = await tx.order.create({
        data: {
          type: dto.type,
          tableId: dto.tableId ?? null,
          customerId: dto.customerId ?? null,
          userId: user.id,
          discountId: discount?.id ?? null,
          guests: dto.guests ?? 1,
          notes: dto.notes ?? null,
          deliveryAddress,
          ...totals,
          items: { create: items.map((i) => ({ ...i, addons: i.addons as unknown as Prisma.InputJsonValue })) },
        },
      });

      if (dto.tableId && dto.type === OrderType.DINE_IN) {
        await this.tables.setStatusTx(tx, dto.tableId, TableStatus.OCCUPIED);
      }

      if (dto.payment) {
        await this.applyPayment(tx, created.id, dto.payment, user.id);
      }

      await this.activity.log(
        user.id,
        'ORDER_CREATED',
        'Order',
        created.id,
        {
          orderNumber: created.orderNumber,
          type: created.type,
          total: totals.total,
          items: items.length,
          paid: !!dto.payment,
        },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id: created.id }, include: ORDER_INCLUDE });
    });

    this.realtime.emit(RealtimeEvents.ORDER_CREATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  // ─────────────────────────────────────────────────────────────── update ──

  async update(id: string, dto: UpdateOrderDto, user: AuthUser): Promise<FullOrder> {
    const before = await this.findOne(id);
    if (before.status === OrderStatus.CANCELLED) throw new BadRequestException('Order is cancelled');

    const discountChanging = dto.discountCode !== undefined;
    const tableChanging = dto.tableId !== undefined && dto.tableId !== before.tableId;

    if (discountChanging && this.isPaidOrRefunded(before)) {
      throw new BadRequestException('Discount cannot be changed on a paid or refunded order');
    }
    if (before.status === OrderStatus.COMPLETED && (discountChanging || tableChanging)) {
      throw new BadRequestException('Completed orders cannot change table or discount');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const data: Prisma.OrderUncheckedUpdateInput = {};
      if (dto.notes !== undefined) data.notes = dto.notes;
      if (dto.guests !== undefined) data.guests = dto.guests;
      if (dto.deliveryAddress !== undefined) data.deliveryAddress = dto.deliveryAddress;

      if (dto.customerId !== undefined) {
        if (dto.customerId) {
          const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
          if (!customer) throw new BadRequestException('Customer not found');
        }
        data.customerId = dto.customerId;
      }

      if (tableChanging) {
        if (dto.tableId) {
          if (before.type !== OrderType.DINE_IN) {
            throw new BadRequestException('tableId is only allowed for DINE_IN orders');
          }
          const table = await tx.diningTable.findUnique({ where: { id: dto.tableId } });
          if (!table) throw new BadRequestException('Table not found');
          if (!table.isActive) throw new BadRequestException(`Table ${table.name} is not active`);
        }
        data.tableId = dto.tableId;
      }

      if (discountChanging) {
        if (dto.discountCode) {
          const d = await this.discounts.findByCode(dto.discountCode, tx);
          if (!d) throw new BadRequestException('Invalid discount code');
          data.discountId = d.id;
        } else {
          data.discountId = null;
        }
      }

      await tx.order.update({ where: { id }, data });
      await this.recalculate(tx, id, { strictDiscount: discountChanging && !!dto.discountCode });

      // Table side effects when moving an active order
      if (tableChanging && ACTIVE_ORDER_STATUSES.includes(before.status)) {
        if (before.tableId && !(await this.tables.hasOtherActiveOrders(tx, before.tableId, id))) {
          await this.tables.setStatusTx(tx, before.tableId, TableStatus.AVAILABLE);
        }
        if (dto.tableId) await this.tables.setStatusTx(tx, dto.tableId, TableStatus.OCCUPIED);
      }

      await this.activity.log(user.id, 'ORDER_UPDATED', 'Order', id, { orderNumber: before.orderNumber, changes: dto }, tx);
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });

    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    if (tableChanging) await this.tables.emitTables(before.tableId, order.tableId);
    else await this.tables.emitTables(order.tableId);
    return order;
  }

  // ──────────────────────────────────────────────────────────────── items ──

  async addItems(id: string, dto: AddOrderItemsDto, user: AuthUser): Promise<FullOrder> {
    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const existing = await tx.order.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Order not found');
      this.ensureItemsEditable(existing);

      const items = await this.buildItems(tx, dto.items);
      await tx.orderItem.createMany({
        data: items.map((i) => ({ ...i, orderId: id, addons: i.addons as unknown as Prisma.InputJsonValue })),
      });
      // Re-open the ticket for the kitchen if it had already been completed by the kitchen.
      if (existing.status === OrderStatus.READY || existing.status === OrderStatus.SERVED) {
        await tx.order.update({ where: { id }, data: { status: OrderStatus.PREPARING } });
      }
      await this.recalculate(tx, id);
      await this.activity.log(
        user.id,
        'ORDER_ITEMS_ADDED',
        'Order',
        id,
        { orderNumber: existing.orderNumber, items: items.map((i) => ({ name: i.name, quantity: i.quantity })) },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  async updateItem(id: string, itemId: string, dto: UpdateOrderItemDto, user: AuthUser): Promise<FullOrder> {
    let statusChanged: OrderStatus | null = null;
    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const existing = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!existing) throw new NotFoundException('Order not found');
      const item = existing.items.find((i) => i.id === itemId);
      if (!item) throw new NotFoundException('Order item not found');
      if (existing.status === OrderStatus.CANCELLED) throw new BadRequestException('Order is cancelled');
      if (existing.status === OrderStatus.COMPLETED) throw new BadRequestException('Order is completed');

      const quantityChanging = dto.quantity !== undefined && dto.quantity !== item.quantity;
      const cancelling = dto.status === OrderItemStatus.CANCELLED && item.status !== OrderItemStatus.CANCELLED;
      const restoring =
        dto.status !== undefined && dto.status !== OrderItemStatus.CANCELLED && item.status === OrderItemStatus.CANCELLED;
      const affectsTotals = quantityChanging || cancelling || restoring;

      if (affectsTotals) this.ensureItemsEditable(existing);
      if (cancelling) {
        const activeCount = existing.items.filter((i) => i.status !== OrderItemStatus.CANCELLED).length;
        if (activeCount <= 1) {
          throw new BadRequestException('Cannot cancel the last item; cancel the order instead');
        }
      }

      const quantity = dto.quantity ?? item.quantity;
      await tx.orderItem.update({
        where: { id: itemId },
        data: {
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(quantityChanging ? { quantity, total: round2(num(item.price) * quantity) } : {}),
        },
      });

      if (affectsTotals) await this.recalculate(tx, id);
      if (dto.status !== undefined) statusChanged = await this.syncOrderStatusFromItems(tx, id);

      await this.activity.log(
        user.id,
        'ORDER_ITEM_UPDATED',
        'Order',
        id,
        { orderNumber: existing.orderNumber, itemId, item: item.name, changes: dto },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });

    if (statusChanged) {
      this.realtime.emit(RealtimeEvents.ORDER_STATUS, { id: order.id, orderNumber: order.orderNumber, status: order.status });
    }
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  async removeItem(id: string, itemId: string, user: AuthUser): Promise<FullOrder> {
    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const existing = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!existing) throw new NotFoundException('Order not found');
      const item = existing.items.find((i) => i.id === itemId);
      if (!item) throw new NotFoundException('Order item not found');
      this.ensureItemsEditable(existing);
      const remainingActive = existing.items.filter(
        (i) => i.id !== itemId && i.status !== OrderItemStatus.CANCELLED,
      ).length;
      if (remainingActive === 0) {
        throw new BadRequestException('Cannot remove the last item; cancel the order instead');
      }
      await tx.orderItem.delete({ where: { id: itemId } });
      await this.recalculate(tx, id);
      await this.syncOrderStatusFromItems(tx, id);
      await this.activity.log(
        user.id,
        'ORDER_ITEM_REMOVED',
        'Order',
        id,
        { orderNumber: existing.orderNumber, item: item.name, quantity: item.quantity },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  // ─────────────────────────────────────────────────────────────── status ──

  async updateStatus(id: string, status: OrderStatus, user: AuthUser): Promise<FullOrder> {
    if (status === OrderStatus.CANCELLED) {
      if (!CANCEL_ROLES.includes(user.role)) {
        throw new ForbiddenException('Only ADMIN, MANAGER or CASHIER can cancel orders');
      }
      return this.cancel(id, {}, user);
    }

    const before = await this.findOne(id);
    if (before.status === status) return before;
    if (before.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cancelled orders cannot change status');
    }
    if (before.status === OrderStatus.COMPLETED) {
      throw new BadRequestException('Completed orders cannot change status');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      await tx.order.update({
        where: { id },
        data: {
          status,
          ...(status === OrderStatus.COMPLETED ? { completedAt: new Date() } : {}),
        },
      });
      if (ITEM_STATUS_CASCADE.includes(status)) {
        await tx.orderItem.updateMany({
          where: { orderId: id, status: { not: OrderItemStatus.CANCELLED } },
          data: { status: status as unknown as OrderItemStatus },
        });
      }
      if (status === OrderStatus.COMPLETED) await this.releaseTable(tx, before.tableId, id);

      await this.activity.log(
        user.id,
        'ORDER_STATUS_CHANGED',
        'Order',
        id,
        { orderNumber: before.orderNumber, from: before.status, to: status },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });

    this.realtime.emit(RealtimeEvents.ORDER_STATUS, { id: order.id, orderNumber: order.orderNumber, status: order.status });
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  async cancel(id: string, dto: CancelOrderDto, user: AuthUser): Promise<FullOrder> {
    const before = await this.findOne(id);
    if (before.status === OrderStatus.CANCELLED) throw new BadRequestException('Order is already cancelled');
    if (before.status === OrderStatus.COMPLETED) {
      throw new BadRequestException('Completed orders cannot be cancelled; refund them instead');
    }
    if (before.paymentStatus === PaymentStatus.PAID || before.paymentStatus === PaymentStatus.PARTIAL) {
      throw new BadRequestException('Order has payments; refund it before cancelling');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const reasonNote = dto.reason ? `Cancelled: ${dto.reason}` : null;
      await tx.order.update({
        where: { id },
        data: {
          status: OrderStatus.CANCELLED,
          ...(reasonNote ? { notes: before.notes ? `${before.notes}\n${reasonNote}` : reasonNote } : {}),
        },
      });
      await tx.orderItem.updateMany({
        where: { orderId: id, status: { not: OrderItemStatus.CANCELLED } },
        data: { status: OrderItemStatus.CANCELLED },
      });
      await this.releaseTable(tx, before.tableId, id);
      await this.activity.log(
        user.id,
        'ORDER_CANCELLED',
        'Order',
        id,
        { orderNumber: before.orderNumber, reason: dto.reason ?? null, total: before.total },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });

    this.realtime.emit(RealtimeEvents.ORDER_STATUS, { id: order.id, orderNumber: order.orderNumber, status: order.status });
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  // ───────────────────────────────────────────────────────────── payments ──

  async addPayment(id: string, dto: PaymentInputDto, user: AuthUser): Promise<FullOrder> {
    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const existing = await tx.order.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Order not found');
      const payment = await this.applyPayment(tx, id, dto, user.id);
      await this.activity.log(
        user.id,
        'PAYMENT_RECEIVED',
        'Order',
        id,
        {
          orderNumber: existing.orderNumber,
          paymentId: payment.id,
          amount: payment.amount,
          method: payment.method,
          change: payment.change,
        },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    await this.tables.emitTables(order.tableId);
    return order;
  }

  async refund(id: string, dto: RefundOrderDto, user: AuthUser): Promise<FullOrder> {
    const order = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const existing = await tx.order.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Order not found');
      if (existing.paymentStatus !== PaymentStatus.PAID && existing.paymentStatus !== PaymentStatus.PARTIAL) {
        throw new BadRequestException('Only paid or partially paid orders can be refunded');
      }
      await tx.order.update({ where: { id }, data: { paymentStatus: PaymentStatus.REFUNDED } });

      // Reverse the customer credit that was granted when the order became PAID.
      if (existing.paymentStatus === PaymentStatus.PAID && existing.customerId) {
        const settings = await this.settings.get(tx);
        const customer = await tx.customer.findUnique({ where: { id: existing.customerId } });
        if (customer) {
          const total = num(existing.total);
          const points = Math.floor(total * num(settings.loyaltyRate));
          await tx.customer.update({
            where: { id: customer.id },
            data: {
              visits: Math.max(0, customer.visits - 1),
              totalSpent: Math.max(0, round2(num(customer.totalSpent) - total)),
              loyaltyPoints: Math.max(0, customer.loyaltyPoints - points),
            },
          });
        }
      }

      await this.activity.log(
        user.id,
        'ORDER_REFUNDED',
        'Order',
        id,
        { orderNumber: existing.orderNumber, amount: existing.paidAmount, reason: dto.reason ?? null },
        tx,
      );
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE });
    });
    this.realtime.emit(RealtimeEvents.ORDER_UPDATED, order);
    return order;
  }

  // ────────────────────────────────────────────────────────────── helpers ──

  /** Row-level lock to serialize concurrent mutations of the same order. */
  private async lockOrder(tx: PrismaTx, id: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
  }

  private isPaidOrRefunded(order: { paymentStatus: PaymentStatus }): boolean {
    return order.paymentStatus === PaymentStatus.PAID || order.paymentStatus === PaymentStatus.REFUNDED;
  }

  private ensureItemsEditable(order: { status: OrderStatus; paymentStatus: PaymentStatus }): void {
    if (order.status === OrderStatus.CANCELLED) throw new BadRequestException('Order is cancelled');
    if (order.status === OrderStatus.COMPLETED) throw new BadRequestException('Order is completed');
    if (this.isPaidOrRefunded(order)) {
      throw new BadRequestException('Order is already paid; items can no longer be changed');
    }
  }

  private parseStatuses(value?: string): OrderStatus[] | undefined {
    if (!value) return undefined;
    const parts = value
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const valid = Object.values(OrderStatus) as string[];
    const invalid = parts.filter((p) => !valid.includes(p));
    if (invalid.length) {
      throw new BadRequestException(`Invalid status value(s): ${invalid.join(', ')}. Allowed: ${valid.join(', ')}`);
    }
    return parts as OrderStatus[];
  }

  /** Validates menu items/addons and builds price snapshots for new order items. */
  private async buildItems(tx: PrismaTx, inputs: OrderItemInputDto[]) {
    const ids = [...new Set(inputs.map((i) => i.menuItemId))];
    const menuItems = await tx.menuItem.findMany({ where: { id: { in: ids } }, include: { addons: true } });
    const byId = new Map(menuItems.map((m) => [m.id, m]));

    return inputs.map((input) => {
      const mi = byId.get(input.menuItemId);
      if (!mi) throw new BadRequestException(`Menu item ${input.menuItemId} not found`);
      if (!mi.isAvailable) throw new BadRequestException(`"${mi.name}" is currently unavailable`);
      const addons: ItemAddonSnapshot[] = [...new Set(input.addonIds ?? [])].map((addonId) => {
        const addon = mi.addons.find((a) => a.id === addonId);
        if (!addon) throw new BadRequestException(`Addon ${addonId} does not belong to "${mi.name}"`);
        return { id: addon.id, name: addon.name, price: num(addon.price) };
      });
      const unit = round2(num(mi.price) + addons.reduce((s, a) => s + a.price, 0));
      return {
        menuItemId: mi.id,
        name: mi.name,
        price: unit,
        quantity: input.quantity,
        addons,
        notes: input.notes?.trim() || null,
        total: round2(unit * input.quantity),
      };
    });
  }

  /**
   * Recomputes all money fields of an order from its items, discount and settings.
   * With `strictDiscount`, an inapplicable discount raises 400; otherwise it is dropped.
   * Also recomputes paymentStatus and credits the customer when the order becomes PAID.
   */
  private async recalculate(tx: PrismaTx, orderId: string, opts: { strictDiscount?: boolean } = {}) {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: true, discount: true },
    });
    const settings = await this.settings.get(tx);
    const items = order.items.map((i) => ({
      price: num(i.price),
      quantity: i.quantity,
      cancelled: i.status === OrderItemStatus.CANCELLED,
    }));
    const preSubtotal = calculateTotals({ items, type: order.type, taxRate: 0, serviceChargeRate: 0 }).subtotal;

    let discountId = order.discountId;
    let discount: { type: DiscountType; value: number } | null = null;
    if (order.discount) {
      const ev = evaluateDiscount(order.discount, preSubtotal);
      if (ev.valid) {
        discount = { type: order.discount.type, value: num(order.discount.value) };
      } else if (opts.strictDiscount) {
        throw new BadRequestException(ev.message);
      } else {
        discountId = null;
      }
    }

    const totals = calculateTotals({
      items,
      type: order.type,
      taxRate: num(settings.taxRate),
      serviceChargeRate: num(settings.serviceChargeRate),
      discount,
    });

    const paid = num(order.paidAmount);
    let paymentStatus = order.paymentStatus;
    if (paymentStatus !== PaymentStatus.REFUNDED) {
      paymentStatus = paid <= 0 ? PaymentStatus.UNPAID : paid >= totals.total - EPS ? PaymentStatus.PAID : PaymentStatus.PARTIAL;
    }

    await tx.order.update({ where: { id: orderId }, data: { ...totals, discountId, paymentStatus } });

    if (order.paymentStatus !== PaymentStatus.PAID && paymentStatus === PaymentStatus.PAID && order.customerId) {
      await this.creditCustomer(tx, order.customerId, totals.total, num(settings.loyaltyRate));
    }
  }

  /** Applies a payment to an order inside a transaction. */
  private async applyPayment(tx: PrismaTx, orderId: string, dto: PaymentInputDto, userId: string) {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (order.status === OrderStatus.CANCELLED) throw new BadRequestException('Cannot pay a cancelled order');
    if (order.paymentStatus === PaymentStatus.PAID) throw new BadRequestException('Order is already paid');
    if (order.paymentStatus === PaymentStatus.REFUNDED) throw new BadRequestException('Order has been refunded');

    const total = num(order.total);
    const paid = num(order.paidAmount);
    const balance = round2(total - paid);
    if (balance <= 0) throw new BadRequestException('Order is already paid');

    const requested = round2(dto.amount);
    const tendered = round2(dto.tendered ?? requested);
    if (tendered + EPS < requested) {
      throw new BadRequestException('Tendered amount cannot be less than the payment amount');
    }
    // Any amount above the outstanding balance is returned as change.
    const amount = Math.min(requested, balance);
    const change = round2(Math.max(tendered - amount, 0));
    const newPaid = round2(paid + amount);
    const paymentStatus = newPaid >= total - EPS ? PaymentStatus.PAID : PaymentStatus.PARTIAL;

    const payment = await tx.payment.create({
      data: {
        orderId,
        amount,
        tendered,
        change,
        method: dto.method,
        reference: dto.reference ?? null,
        receivedById: userId,
      },
    });
    await tx.order.update({ where: { id: orderId }, data: { paidAmount: newPaid, paymentStatus } });

    if (paymentStatus === PaymentStatus.PAID && order.customerId) {
      const settings = await this.settings.get(tx);
      await this.creditCustomer(tx, order.customerId, total, num(settings.loyaltyRate));
    }
    return payment;
  }

  private async creditCustomer(tx: PrismaTx, customerId: string, total: number, loyaltyRate: number) {
    await tx.customer.update({
      where: { id: customerId },
      data: {
        visits: { increment: 1 },
        totalSpent: { increment: total },
        loyaltyPoints: { increment: Math.floor(total * loyaltyRate) },
      },
    });
  }

  /** Table → CLEANING when the order was the last active order on it. */
  private async releaseTable(tx: PrismaTx, tableId: string | null, orderId: string) {
    if (!tableId) return;
    if (!(await this.tables.hasOtherActiveOrders(tx, tableId, orderId))) {
      await this.tables.setStatusTx(tx, tableId, TableStatus.CLEANING);
    }
  }

  /**
   * Keeps the order status in step with kitchen progress on individual items:
   * PENDING → PREPARING when work starts, → READY when all active items are ready,
   * → SERVED when all active items are served. Returns the new status if changed.
   */
  private async syncOrderStatusFromItems(tx: PrismaTx, orderId: string): Promise<OrderStatus | null> {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    if (!KITCHEN_STATUSES.includes(order.status) && order.status !== OrderStatus.SERVED) return null;
    const active = order.items.filter((i) => i.status !== OrderItemStatus.CANCELLED);
    if (active.length === 0) return null;

    const all = (...s: OrderItemStatus[]) => active.every((i) => s.includes(i.status));
    let next: OrderStatus = order.status;
    if (all(OrderItemStatus.SERVED)) next = OrderStatus.SERVED;
    else if (all(OrderItemStatus.READY, OrderItemStatus.SERVED)) next = OrderStatus.READY;
    else if (active.some((i) => i.status !== OrderItemStatus.PENDING)) next = OrderStatus.PREPARING;
    else next = OrderStatus.PENDING;

    // Only move forward automatically, except re-opening READY/SERVED tickets that got new work.
    const rank: Record<OrderStatus, number> = {
      PENDING: 0,
      PREPARING: 1,
      READY: 2,
      SERVED: 3,
      COMPLETED: 4,
      CANCELLED: 5,
    };
    const reopen = (order.status === OrderStatus.READY || order.status === OrderStatus.SERVED) && rank[next] < rank[order.status] && next !== OrderStatus.PENDING;
    if (next === order.status || (rank[next] < rank[order.status] && !reopen)) return null;

    await tx.order.update({ where: { id: orderId }, data: { status: next } });
    return next;
  }
}
