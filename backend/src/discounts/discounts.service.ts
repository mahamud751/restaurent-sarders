import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DiscountType } from '@prisma/client';
import { PrismaService, PrismaTx } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { evaluateDiscount } from './discount.utils';
import { CreateDiscountDto, UpdateDiscountDto } from './dto/discount.dto';

@Injectable()
export class DiscountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  findAll() {
    return this.prisma.discount.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      include: { _count: { select: { orders: true } } },
    });
  }

  async findOne(id: string) {
    const discount = await this.prisma.discount.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!discount) throw new NotFoundException('Discount not found');
    return discount;
  }

  findByCode(code: string, tx?: PrismaTx) {
    const client = tx ?? this.prisma;
    return client.discount.findFirst({ where: { code: { equals: code.trim(), mode: 'insensitive' } } });
  }

  async validate(code: string, subtotal: number) {
    const discount = await this.findByCode(code);
    if (!discount) return { valid: false, discountAmount: 0, message: 'Discount code not found' };
    const result = evaluateDiscount(discount, subtotal);
    return { ...result, discount };
  }

  async create(dto: CreateDiscountDto, userId: string) {
    this.checkValue(dto.type, dto.value);
    const discount = await this.prisma.discount.create({
      data: { ...dto, expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null },
    });
    await this.activity.log(userId, 'DISCOUNT_CREATED', 'Discount', discount.id, { code: discount.code });
    return discount;
  }

  async update(id: string, dto: UpdateDiscountDto, userId: string) {
    const existing = await this.findOne(id);
    this.checkValue(dto.type ?? existing.type, dto.value ?? Number(existing.value));
    const { expiresAt, ...rest } = dto;
    const discount = await this.prisma.discount.update({
      where: { id },
      data: {
        ...rest,
        ...(expiresAt !== undefined ? { expiresAt: expiresAt ? new Date(expiresAt) : null } : {}),
      },
    });
    await this.activity.log(userId, 'DISCOUNT_UPDATED', 'Discount', id, dto);
    return discount;
  }

  async remove(id: string, userId: string) {
    const existing = await this.findOne(id);
    // Orders keep their computed discountAmount; discountId is set NULL by the FK.
    await this.prisma.discount.delete({ where: { id } });
    await this.activity.log(userId, 'DISCOUNT_DELETED', 'Discount', id, { code: existing.code });
    return { success: true, message: 'Discount deleted' };
  }

  private checkValue(type: DiscountType, value: number) {
    if (type === DiscountType.PERCENT && value > 100) {
      throw new BadRequestException('Percent discount value cannot exceed 100');
    }
  }
}
