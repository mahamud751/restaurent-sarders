import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReservationStatus, TableStatus } from '@prisma/client';
import { PrismaService, PrismaTx } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { RealtimeEvents, RealtimeGateway } from '../realtime/realtime.gateway';
import { TablesService } from '../tables/tables.service';
import { dayRange } from '../common/utils/dates';
import {
  CreateReservationDto,
  PublicReservationDto,
  ReservationQueryDto,
  UpdateReservationDto,
} from './dto/reservation.dto';

const INCLUDE = {
  table: { select: { id: true, name: true, capacity: true, area: true } },
} satisfies Prisma.ReservationInclude;

const TWO_HOURS = 2 * 60 * 60 * 1000;
const CLOSED: ReservationStatus[] = [ReservationStatus.COMPLETED, ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW];

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
    private readonly realtime: RealtimeGateway,
    private readonly tables: TablesService,
  ) {}

  findAll(q: ReservationQueryDto) {
    const where: Prisma.ReservationWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.date ? (() => { const r = dayRange(q.date!); return { dateTime: { gte: r.from, lte: r.to } }; })() : {}),
    };
    return this.prisma.reservation.findMany({ where, include: INCLUDE, orderBy: { dateTime: 'asc' } });
  }

  async findOne(id: string) {
    const r = await this.prisma.reservation.findUnique({ where: { id }, include: INCLUDE });
    if (!r) throw new NotFoundException('Reservation not found');
    return r;
  }

  async createPublic(dto: PublicReservationDto) {
    const dateTime = new Date(dto.dateTime);
    if (dateTime.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new BadRequestException('Reservation time must be in the future');
    }
    const customer = await this.prisma.customer.findUnique({ where: { phone: dto.phone.trim() } });
    const reservation = await this.prisma.reservation.create({
      data: {
        customerName: dto.customerName,
        phone: dto.phone.trim(),
        email: dto.email ?? null,
        partySize: dto.partySize,
        dateTime,
        notes: dto.notes ?? null,
        status: ReservationStatus.PENDING,
        customerId: customer?.id ?? null,
      },
      include: INCLUDE,
    });
    await this.activity.log(null, 'RESERVATION_REQUESTED', 'Reservation', reservation.id, {
      customerName: reservation.customerName,
      partySize: reservation.partySize,
      dateTime: reservation.dateTime,
      source: 'website',
    });
    this.realtime.emit(RealtimeEvents.RESERVATION_CREATED, reservation);
    return reservation;
  }

  async create(dto: CreateReservationDto, userId: string) {
    const reservation = await this.prisma.$transaction(async (tx) => {
      if (dto.tableId) await this.ensureTable(tx, dto.tableId);
      let customerId = dto.customerId ?? null;
      if (customerId) {
        const c = await tx.customer.findUnique({ where: { id: customerId } });
        if (!c) throw new BadRequestException('Customer not found');
      } else {
        const c = await tx.customer.findUnique({ where: { phone: dto.phone.trim() } });
        customerId = c?.id ?? null;
      }
      const created = await tx.reservation.create({
        data: {
          customerName: dto.customerName,
          phone: dto.phone.trim(),
          email: dto.email ?? null,
          partySize: dto.partySize,
          dateTime: new Date(dto.dateTime),
          notes: dto.notes ?? null,
          status: dto.status ?? ReservationStatus.CONFIRMED,
          tableId: dto.tableId ?? null,
          customerId,
        },
        include: INCLUDE,
      });
      await this.applyTableEffects(tx, created.status, created.tableId, created.dateTime);
      await this.activity.log(
        userId,
        'RESERVATION_CREATED',
        'Reservation',
        created.id,
        { customerName: created.customerName, dateTime: created.dateTime, partySize: created.partySize },
        tx,
      );
      return created;
    });
    this.realtime.emit(RealtimeEvents.RESERVATION_CREATED, reservation);
    await this.tables.emitTables(reservation.tableId);
    return reservation;
  }

  async update(id: string, dto: UpdateReservationDto, userId: string) {
    const before = await this.findOne(id);
    const reservation = await this.prisma.$transaction(async (tx) => {
      if (dto.tableId) await this.ensureTable(tx, dto.tableId);
      if (dto.customerId) {
        const c = await tx.customer.findUnique({ where: { id: dto.customerId } });
        if (!c) throw new BadRequestException('Customer not found');
      }
      const { dateTime, ...rest } = dto;
      const updated = await tx.reservation.update({
        where: { id },
        data: { ...rest, ...(dateTime ? { dateTime: new Date(dateTime) } : {}) },
        include: INCLUDE,
      });
      if (before.tableId && before.tableId !== updated.tableId) {
        await this.releaseReservedTable(tx, before.tableId);
      }
      await this.applyTableEffects(tx, updated.status, updated.tableId, updated.dateTime);
      await this.activity.log(userId, 'RESERVATION_UPDATED', 'Reservation', id, dto, tx);
      return updated;
    });
    await this.tables.emitTables(before.tableId, reservation.tableId);
    return reservation;
  }

  async setStatus(id: string, status: ReservationStatus, userId: string) {
    const before = await this.findOne(id);
    const reservation = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.reservation.update({ where: { id }, data: { status }, include: INCLUDE });
      await this.applyTableEffects(tx, status, updated.tableId, updated.dateTime);
      await this.activity.log(
        userId,
        'RESERVATION_STATUS_CHANGED',
        'Reservation',
        id,
        { customerName: updated.customerName, from: before.status, to: status },
        tx,
      );
      return updated;
    });
    await this.tables.emitTables(reservation.tableId);
    return reservation;
  }

  async remove(id: string, userId: string) {
    const before = await this.findOne(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.reservation.delete({ where: { id } });
      if (before.tableId) await this.releaseReservedTable(tx, before.tableId);
    });
    await this.activity.log(userId, 'RESERVATION_DELETED', 'Reservation', id, { customerName: before.customerName });
    await this.tables.emitTables(before.tableId);
    return { success: true, message: 'Reservation deleted' };
  }

  // ---------------------------------------------------------------------------

  private async ensureTable(tx: PrismaTx, tableId: string) {
    const table = await tx.diningTable.findUnique({ where: { id: tableId } });
    if (!table) throw new BadRequestException('Table not found');
    if (!table.isActive) throw new BadRequestException(`Table ${table.name} is not active`);
  }

  /**
   * SEATED → table OCCUPIED; CONFIRMED within the next 2h → table RESERVED (if available);
   * COMPLETED / CANCELLED / NO_SHOW → a RESERVED table is released to AVAILABLE.
   */
  private async applyTableEffects(tx: PrismaTx, status: ReservationStatus, tableId: string | null, dateTime: Date) {
    if (!tableId) return;
    const table = await tx.diningTable.findUnique({ where: { id: tableId } });
    if (!table) return;
    if (status === ReservationStatus.SEATED) {
      await tx.diningTable.update({ where: { id: tableId }, data: { status: TableStatus.OCCUPIED } });
    } else if (status === ReservationStatus.CONFIRMED) {
      const diff = dateTime.getTime() - Date.now();
      if (diff <= TWO_HOURS && diff >= -TWO_HOURS && table.status === TableStatus.AVAILABLE) {
        await tx.diningTable.update({ where: { id: tableId }, data: { status: TableStatus.RESERVED } });
      }
    } else if (CLOSED.includes(status)) {
      await this.releaseReservedTable(tx, tableId);
    }
  }

  private async releaseReservedTable(tx: PrismaTx, tableId: string) {
    const table = await tx.diningTable.findUnique({ where: { id: tableId } });
    if (table?.status === TableStatus.RESERVED) {
      await tx.diningTable.update({ where: { id: tableId }, data: { status: TableStatus.AVAILABLE } });
    }
  }
}
