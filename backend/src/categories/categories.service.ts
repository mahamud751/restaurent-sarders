import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { CategoryQueryDto, CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

const INCLUDE_COUNT = { _count: { select: { items: true } } } as const;

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  findAll(q: CategoryQueryDto) {
    return this.prisma.category.findMany({
      where: q.includeInactive ? {} : { isActive: true },
      include: INCLUDE_COUNT,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({ where: { id }, include: INCLUDE_COUNT });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async create(dto: CreateCategoryDto, userId: string) {
    const category = await this.prisma.category.create({ data: dto, include: INCLUDE_COUNT });
    await this.activity.log(userId, 'CATEGORY_CREATED', 'Category', category.id, { name: category.name });
    return category;
  }

  async update(id: string, dto: UpdateCategoryDto, userId: string) {
    await this.findOne(id);
    const category = await this.prisma.category.update({ where: { id }, data: dto, include: INCLUDE_COUNT });
    await this.activity.log(userId, 'CATEGORY_UPDATED', 'Category', id, dto);
    return category;
  }

  async remove(id: string, userId: string) {
    const category = await this.findOne(id);
    if (category._count.items > 0) {
      throw new ConflictException(
        `Category "${category.name}" has ${category._count.items} menu item(s). Move or delete them first.`,
      );
    }
    await this.prisma.category.delete({ where: { id } });
    await this.activity.log(userId, 'CATEGORY_DELETED', 'Category', id, { name: category.name });
    return { success: true, message: 'Category deleted' };
  }
}
