import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { paginated, paginationArgs } from '../common/dto/pagination.dto';
import { AuthUser, isMgmt } from '../common/types';
import { CreateCustomerDto, CustomerQueryDto, UpdateCustomerDto } from './dto/customer.dto';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  async findAll(q: CustomerQueryDto) {
    const { skip, take, page, limit } = paginationArgs(q);
    const where: Prisma.CustomerWhereInput = q.search
      ? {
          OR: [
            { name: { contains: q.search, mode: 'insensitive' } },
            { phone: { contains: q.search, mode: 'insensitive' } },
            { email: { contains: q.search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({ where, skip, take, orderBy: [{ name: 'asc' }] }),
      this.prisma.customer.count({ where }),
    ]);
    return paginated(data, total, page, limit);
  }

  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            orderNumber: true,
            type: true,
            status: true,
            paymentStatus: true,
            total: true,
            createdAt: true,
          },
        },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async create(dto: CreateCustomerDto, userId: string) {
    const customer = await this.prisma.customer.create({ data: dto });
    await this.activity.log(userId, 'CUSTOMER_CREATED', 'Customer', customer.id, { name: customer.name });
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto, actor: AuthUser) {
    if (dto.loyaltyPoints !== undefined && !isMgmt(actor)) {
      throw new ForbiddenException('Only ADMIN or MANAGER can change loyalty points');
    }
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');
    const customer = await this.prisma.customer.update({ where: { id }, data: dto });
    await this.activity.log(actor.id, 'CUSTOMER_UPDATED', 'Customer', id, dto);
    return customer;
  }

  async remove(id: string, userId: string) {
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');
    await this.prisma.customer.delete({ where: { id } });
    await this.activity.log(userId, 'CUSTOMER_DELETED', 'Customer', id, { name: existing.name });
    return { success: true, message: 'Customer deleted' };
  }
}
