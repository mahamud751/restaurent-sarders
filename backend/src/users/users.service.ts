import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PaymentStatus, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { AuthUser } from '../common/types';
import { num, round2 } from '../common/utils/money';
import { CreateUserDto, UpdateUserDto, UserQueryDto } from './dto/user.dto';
import { USER_SELECT } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  findAll(q: UserQueryDto) {
    const where: Prisma.UserWhereInput = {
      ...(q.role ? { role: q.role } : {}),
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { email: { contains: q.search, mode: 'insensitive' } },
              { phone: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.user.findMany({ where, select: USER_SELECT, orderBy: [{ isActive: 'desc' }, { name: 'asc' }] });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: USER_SELECT });
    if (!user) throw new NotFoundException('User not found');
    const [ordersCount, sales] = await Promise.all([
      this.prisma.order.count({ where: { userId: id } }),
      this.prisma.order.aggregate({
        where: { userId: id, paymentStatus: PaymentStatus.PAID, status: { not: OrderStatus.CANCELLED } },
        _sum: { total: true },
      }),
    ]);
    return { ...user, stats: { ordersCount, salesTotal: round2(num(sales._sum.total)) } };
  }

  async create(dto: CreateUserDto, actor: AuthUser) {
    if (dto.role === Role.ADMIN && actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only ADMIN can create ADMIN users');
    }
    await this.ensureUnique(dto.email, dto.pin ?? undefined);
    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: await bcrypt.hash(dto.password, 10),
        role: dto.role,
        pin: dto.pin ?? null,
        phone: dto.phone ?? null,
        avatar: dto.avatar ?? null,
        isActive: dto.isActive ?? true,
      },
      select: USER_SELECT,
    });
    await this.activity.log(actor.id, 'USER_CREATED', 'User', user.id, { name: user.name, email: user.email, role: user.role });
    return user;
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
    if (actor.role !== Role.ADMIN && (existing.role === Role.ADMIN || dto.role === Role.ADMIN)) {
      throw new ForbiddenException('Only ADMIN can modify ADMIN users');
    }
    if (id === actor.id && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate yourself');
    }
    if (id === actor.id && dto.role && dto.role !== existing.role) {
      throw new BadRequestException('You cannot change your own role');
    }
    await this.ensureUnique(dto.email, dto.pin ?? undefined, id);

    const data: Prisma.UserUpdateInput = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.role !== undefined ? { role: dto.role } : {}),
      ...(dto.pin !== undefined ? { pin: dto.pin } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      ...(dto.avatar !== undefined ? { avatar: dto.avatar } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.password ? { password: await bcrypt.hash(dto.password, 10) } : {}),
    };
    const user = await this.prisma.user.update({ where: { id }, data, select: USER_SELECT });
    const changed = Object.keys(dto).filter((k) => k !== 'password' && k !== 'pin');
    if (dto.password) changed.push('password');
    if (dto.pin !== undefined) changed.push('pin');
    await this.activity.log(actor.id, 'USER_UPDATED', 'User', id, { fields: changed });
    return user;
  }

  async remove(id: string, actor: AuthUser) {
    if (id === actor.id) throw new BadRequestException('You cannot delete yourself');
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
    if (existing.role === Role.ADMIN && actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only ADMIN can delete ADMIN users');
    }
    const user = await this.prisma.user.update({ where: { id }, data: { isActive: false }, select: USER_SELECT });
    await this.activity.log(actor.id, 'USER_DEACTIVATED', 'User', id, { name: existing.name });
    return user;
  }

  private async ensureUnique(email?: string, pin?: string, excludeId?: string) {
    if (email) {
      const e = await this.prisma.user.findUnique({ where: { email } });
      if (e && e.id !== excludeId) throw new ConflictException('Email is already in use');
    }
    if (pin) {
      const p = await this.prisma.user.findUnique({ where: { pin } });
      if (p && p.id !== excludeId) throw new ConflictException('PIN is already in use by another user');
    }
  }
}
