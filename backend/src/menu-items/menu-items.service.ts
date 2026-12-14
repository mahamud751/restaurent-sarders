import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { CreateMenuItemDto, MenuItemQueryDto, UpdateMenuItemDto } from './dto/menu-item.dto';

export const MENU_ITEM_INCLUDE = {
  category: { select: { id: true, name: true, color: true, icon: true } },
  addons: { orderBy: { price: 'asc' } },
} satisfies Prisma.MenuItemInclude;

@Injectable()
export class MenuItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  findAll(q: MenuItemQueryDto) {
    const where: Prisma.MenuItemWhereInput = {
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.available !== undefined ? { isAvailable: q.available } : {}),
      ...(q.featured !== undefined ? { isFeatured: q.featured } : {}),
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { description: { contains: q.search, mode: 'insensitive' } },
              { sku: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.menuItem.findMany({
      where,
      include: MENU_ITEM_INCLUDE,
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.menuItem.findUnique({ where: { id }, include: MENU_ITEM_INCLUDE });
    if (!item) throw new NotFoundException('Menu item not found');
    return item;
  }

  async create(dto: CreateMenuItemDto, userId: string) {
    await this.ensureCategory(dto.categoryId);
    const { addons, ...rest } = dto;
    const item = await this.prisma.menuItem.create({
      data: {
        ...rest,
        ...(addons?.length ? { addons: { create: addons.map((a) => ({ name: a.name, price: a.price })) } } : {}),
      },
      include: MENU_ITEM_INCLUDE,
    });
    await this.activity.log(userId, 'MENU_ITEM_CREATED', 'MenuItem', item.id, { name: item.name, price: dto.price });
    return item;
  }

  async update(id: string, dto: UpdateMenuItemDto, userId: string) {
    await this.findOne(id);
    if (dto.categoryId) await this.ensureCategory(dto.categoryId);
    const { addons, ...rest } = dto;
    const item = await this.prisma.$transaction(async (tx) => {
      if (addons !== undefined) {
        await tx.menuAddon.deleteMany({ where: { menuItemId: id } });
        if (addons.length) {
          await tx.menuAddon.createMany({
            data: addons.map((a) => ({ menuItemId: id, name: a.name, price: a.price })),
          });
        }
      }
      return tx.menuItem.update({ where: { id }, data: rest, include: MENU_ITEM_INCLUDE });
    });
    await this.activity.log(userId, 'MENU_ITEM_UPDATED', 'MenuItem', id, { ...rest, addonsReplaced: addons !== undefined });
    return item;
  }

  async setAvailability(id: string, isAvailable: boolean, userId: string) {
    await this.findOne(id);
    const item = await this.prisma.menuItem.update({ where: { id }, data: { isAvailable }, include: MENU_ITEM_INCLUDE });
    await this.activity.log(userId, 'MENU_ITEM_AVAILABILITY', 'MenuItem', id, { name: item.name, isAvailable });
    return item;
  }

  async remove(id: string, userId: string) {
    const item = await this.findOne(id);
    // Order items keep their snapshot (menuItemId is set to NULL by the FK).
    await this.prisma.menuItem.delete({ where: { id } });
    await this.activity.log(userId, 'MENU_ITEM_DELETED', 'MenuItem', id, { name: item.name });
    return { success: true, message: 'Menu item deleted' };
  }

  private async ensureCategory(categoryId: string) {
    const category = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) throw new BadRequestException('categoryId does not reference an existing category');
  }
}
