import { Injectable, NotFoundException } from '@nestjs/common';
import { InventoryItem, Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { RealtimeEvents, RealtimeGateway } from '../realtime/realtime.gateway';
import { num } from '../common/utils/money';
import {
  CreateInventoryItemDto,
  InventoryQueryDto,
  StockMovementDto,
  UpdateInventoryItemDto,
} from './dto/inventory.dto';

const round3 = (v: number) => Math.round((v + Number.EPSILON) * 1000) / 1000;

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private withLowStock<T extends Pick<InventoryItem, 'quantity' | 'minQuantity'>>(item: T) {
    return { ...item, isLowStock: num(item.quantity) <= num(item.minQuantity) };
  }

  async findAll(q: InventoryQueryDto) {
    const where: Prisma.InventoryItemWhereInput = {
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { supplier: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(q.lowStock ? { quantity: { lte: this.prisma.inventoryItem.fields.minQuantity } } : {}),
    };
    const items = await this.prisma.inventoryItem.findMany({ where, orderBy: { name: 'asc' } });
    return items.map((i) => this.withLowStock(i));
  }

  async findOne(id: string) {
    const item = await this.prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { user: { select: { id: true, name: true } } },
        },
      },
    });
    if (!item) throw new NotFoundException('Inventory item not found');
    return this.withLowStock(item);
  }

  async create(dto: CreateInventoryItemDto, userId: string) {
    const item = await this.prisma.$transaction(async (tx) => {
      const created = await tx.inventoryItem.create({ data: dto });
      if (dto.quantity && dto.quantity > 0) {
        await tx.stockMovement.create({
          data: {
            inventoryItemId: created.id,
            type: StockMovementType.IN,
            quantity: dto.quantity,
            note: 'Opening stock',
            userId,
          },
        });
      }
      await this.activity.log(userId, 'INVENTORY_CREATED', 'InventoryItem', created.id, { name: created.name }, tx);
      return created;
    });
    const shaped = this.withLowStock(item);
    if (shaped.isLowStock && num(item.minQuantity) > 0) this.realtime.emit(RealtimeEvents.INVENTORY_LOW, shaped);
    return shaped;
  }

  async update(id: string, dto: UpdateInventoryItemDto, userId: string) {
    const before = await this.prisma.inventoryItem.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Inventory item not found');
    const item = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.inventoryItem.update({ where: { id }, data: dto });
      if (dto.quantity !== undefined && round3(dto.quantity) !== round3(num(before.quantity))) {
        await tx.stockMovement.create({
          data: { inventoryItemId: id, type: StockMovementType.ADJUSTMENT, quantity: dto.quantity, note: 'Manual edit', userId },
        });
      }
      await this.activity.log(userId, 'INVENTORY_UPDATED', 'InventoryItem', id, dto, tx);
      return updated;
    });
    this.maybeEmitLow(before, item);
    return this.withLowStock(item);
  }

  async remove(id: string, userId: string) {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Inventory item not found');
    await this.prisma.inventoryItem.delete({ where: { id } });
    await this.activity.log(userId, 'INVENTORY_DELETED', 'InventoryItem', id, { name: item.name });
    return { success: true, message: 'Inventory item deleted' };
  }

  async addMovement(id: string, dto: StockMovementDto, userId: string) {
    const { before, after } = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${id} FOR UPDATE`;
      const current = await tx.inventoryItem.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Inventory item not found');
      const qty = num(current.quantity);
      let next: number;
      switch (dto.type) {
        case StockMovementType.IN:
          next = qty + dto.quantity;
          break;
        case StockMovementType.OUT:
        case StockMovementType.WASTE:
          next = Math.max(0, qty - dto.quantity);
          break;
        case StockMovementType.ADJUSTMENT:
        default:
          next = dto.quantity;
      }
      next = round3(next);
      await tx.stockMovement.create({
        data: { inventoryItemId: id, type: dto.type, quantity: dto.quantity, note: dto.note ?? null, userId },
      });
      const updated = await tx.inventoryItem.update({ where: { id }, data: { quantity: next } });
      await this.activity.log(
        userId,
        'INVENTORY_MOVEMENT',
        'InventoryItem',
        id,
        { name: current.name, type: dto.type, quantity: dto.quantity, from: qty, to: next, note: dto.note ?? null },
        tx,
      );
      return { before: current, after: updated };
    });
    this.maybeEmitLow(before, after);
    return this.withLowStock(after);
  }

  /** Emits `inventory:low` when an item crosses (or stays at/below) its threshold after a decrease. */
  private maybeEmitLow(before: InventoryItem, after: InventoryItem) {
    const min = num(after.minQuantity);
    const wasLow = num(before.quantity) <= num(before.minQuantity);
    const isLow = num(after.quantity) <= min;
    if (isLow && min > 0 && (!wasLow || num(after.quantity) < num(before.quantity))) {
      this.realtime.emit(RealtimeEvents.INVENTORY_LOW, this.withLowStock(after));
    }
  }
}
