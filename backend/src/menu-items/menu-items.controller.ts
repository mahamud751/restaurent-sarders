import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { MGMT, Public, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { AuthUser } from '../common/types';
import {
  AvailabilityDto,
  CreateMenuItemDto,
  MenuItemEntity,
  MenuItemQueryDto,
  UpdateMenuItemDto,
} from './dto/menu-item.dto';
import { MenuItemsService } from './menu-items.service';

@ApiTags('Menu Items')
@Controller('menu-items')
export class MenuItemsController {
  constructor(private readonly items: MenuItemsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List menu items with category and addons (public)' })
  @ApiOkResponse({ type: [MenuItemEntity] })
  findAll(@Query() query: MenuItemQueryDto) {
    return this.items.findAll(query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a menu item (public)' })
  @ApiOkResponse({ type: MenuItemEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.items.findOne(id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Post()
  @ApiOperation({ summary: 'Create a menu item with optional addons (Mgmt)' })
  @ApiCreatedResponse({ type: MenuItemEntity })
  create(@Body() dto: CreateMenuItemDto, @CurrentUser() user: AuthUser) {
    return this.items.create(dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a menu item; `addons` (if sent) replaces all addons (Mgmt)' })
  @ApiOkResponse({ type: MenuItemEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMenuItemDto, @CurrentUser() user: AuthUser) {
    return this.items.update(id, dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT, Role.KITCHEN)
  @Patch(':id/availability')
  @ApiOperation({ summary: 'Toggle availability (Mgmt, KITCHEN)' })
  @ApiOkResponse({ type: MenuItemEntity })
  setAvailability(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AvailabilityDto, @CurrentUser() user: AuthUser) {
    return this.items.setAvailability(id, dto.isAvailable, user.id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a menu item (Mgmt). Past order items keep their snapshot' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.items.remove(id, user.id);
  }
}
