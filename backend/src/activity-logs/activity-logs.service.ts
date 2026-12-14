import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService, PrismaTx } from '../prisma/prisma.service';
import { paginated, paginationArgs } from '../common/dto/pagination.dto';
import { resolveRange } from '../common/utils/dates';
import { serialize } from '../common/utils/serialize';
import { ActivityLogQueryDto } from './dto/activity-log-query.dto';

@Injectable()
export class ActivityLogsService {
  private readonly logger = new Logger(ActivityLogsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes an activity log entry. When `tx` is given, the entry is written inside the
   * caller's transaction; otherwise failures are logged but never break the request.
   */
  async log(
    userId: string | null | undefined,
    action: string,
    entity: string,
    entityId?: string | null,
    details?: unknown,
    tx?: PrismaTx,
  ): Promise<void> {
    const data: Prisma.ActivityLogUncheckedCreateInput = {
      userId: userId ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      details:
        details === undefined || details === null
          ? Prisma.JsonNull
          : (serialize(details) as Prisma.InputJsonValue),
    };
    if (tx) {
      await tx.activityLog.create({ data });
      return;
    }
    try {
      await this.prisma.activityLog.create({ data });
    } catch (err) {
      this.logger.warn(`Failed to write activity log ${action}: ${(err as Error).message}`);
    }
  }

  async findAll(q: ActivityLogQueryDto) {
    const { skip, take, page, limit } = paginationArgs(q);
    const range = resolveRange(q.from, q.to);
    const where: Prisma.ActivityLogWhereInput = {
      ...(q.userId ? { userId: q.userId } : {}),
      ...(q.entity ? { entity: { equals: q.entity, mode: 'insensitive' } } : {}),
      ...(q.action ? { action: { contains: q.action, mode: 'insensitive' } } : {}),
      ...(range.from || range.to
        ? { createdAt: { ...(range.from ? { gte: range.from } : {}), ...(range.to ? { lte: range.to } : {}) } }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.activityLog.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, role: true } } },
      }),
      this.prisma.activityLog.count({ where }),
    ]);
    return paginated(data, total, page, limit);
  }
}
