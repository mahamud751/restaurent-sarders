import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { paginated, paginationArgs } from '../common/dto/pagination.dto';
import { resolveRange } from '../common/utils/dates';
import { CreateExpenseDto, ExpenseQueryDto, UpdateExpenseDto } from './dto/expense.dto';

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Ingredients',
  'Supplies',
  'Rent',
  'Utilities',
  'Salaries',
  'Maintenance',
  'Marketing',
  'Equipment',
  'Other',
];

const INCLUDE = { user: { select: { id: true, name: true } } } satisfies Prisma.ExpenseInclude;

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  async findAll(q: ExpenseQueryDto) {
    const { skip, take, page, limit } = paginationArgs(q);
    const range = resolveRange(q.from, q.to);
    const where: Prisma.ExpenseWhereInput = {
      ...(q.category ? { category: { equals: q.category, mode: 'insensitive' } } : {}),
      ...(range.from || range.to
        ? { date: { ...(range.from ? { gte: range.from } : {}), ...(range.to ? { lte: range.to } : {}) } }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.expense.findMany({ where, skip, take, orderBy: { date: 'desc' }, include: INCLUDE }),
      this.prisma.expense.count({ where }),
    ]);
    return paginated(data, total, page, limit);
  }

  async categories(): Promise<string[]> {
    const rows = await this.prisma.expense.findMany({ distinct: ['category'], select: { category: true } });
    return [...new Set([...DEFAULT_EXPENSE_CATEGORIES, ...rows.map((r) => r.category)])].sort((a, b) =>
      a.localeCompare(b),
    );
  }

  async findOne(id: string) {
    const expense = await this.prisma.expense.findUnique({ where: { id }, include: INCLUDE });
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  async create(dto: CreateExpenseDto, userId: string) {
    const expense = await this.prisma.expense.create({
      data: { ...dto, date: dto.date ? new Date(dto.date) : new Date(), userId },
      include: INCLUDE,
    });
    await this.activity.log(userId, 'EXPENSE_CREATED', 'Expense', expense.id, {
      title: expense.title,
      amount: dto.amount,
      category: expense.category,
    });
    return expense;
  }

  async update(id: string, dto: UpdateExpenseDto, userId: string) {
    await this.findOne(id);
    const { date, ...rest } = dto;
    const expense = await this.prisma.expense.update({
      where: { id },
      data: { ...rest, ...(date ? { date: new Date(date) } : {}) },
      include: INCLUDE,
    });
    await this.activity.log(userId, 'EXPENSE_UPDATED', 'Expense', id, dto);
    return expense;
  }

  async remove(id: string, userId: string) {
    const expense = await this.findOne(id);
    await this.prisma.expense.delete({ where: { id } });
    await this.activity.log(userId, 'EXPENSE_DELETED', 'Expense', id, { title: expense.title, amount: expense.amount });
    return { success: true, message: 'Expense deleted' };
  }
}
