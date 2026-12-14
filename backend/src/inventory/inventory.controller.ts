import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { MGMT, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { AuthUser } from '../common/types';
import {
  CreateInventoryItemDto,
  InventoryItemDetailEntity,
  InventoryItemEntity,
  InventoryQueryDto,
  StockMovementDto,
  UpdateInventoryItemDto,
} from './dto/inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory')
@ApiBearerAuth()
@Roles(...MGMT)
@ApiForbiddenResponse({ description: 'Mgmt only (GET also KITCHEN)' })
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Roles(...MGMT, Role.KITCHEN)
  @Get()
  @ApiOperation({ summary: 'List inventory items with computed isLowStock (Mgmt, KITCHEN)' })
  @ApiOkResponse({ type: [InventoryItemEntity] })
  findAll(@Query() query: InventoryQueryDto) {
    return this.inventory.findAll(query);
  }

  @Roles(...MGMT, Role.KITCHEN)
  @Get(':id')
  @ApiOperation({ summary: 'Get an inventory item with its last 50 movements (Mgmt, KITCHEN)' })
  @ApiOkResponse({ type: InventoryItemDetailEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.inventory.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create an inventory item (Mgmt)' })
  @ApiCreatedResponse({ type: InventoryItemEntity })
  create(@Body() dto: CreateInventoryItemDto, @CurrentUser() user: AuthUser) {
    return this.inventory.create(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an inventory item (Mgmt)' })
  @ApiOkResponse({ type: InventoryItemEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateInventoryItemDto, @CurrentUser() user: AuthUser) {
    return this.inventory.update(id, dto, user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an inventory item (Mgmt)' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.inventory.remove(id, user.id);
  }

  @Post(':id/movements')
  @ApiOperation({ summary: 'Record a stock movement; returns the updated item (Mgmt)' })
  @ApiCreatedResponse({ type: InventoryItemEntity })
  addMovement(@Param('id', ParseUUIDPipe) id: string, @Body() dto: StockMovementDto, @CurrentUser() user: AuthUser) {
    return this.inventory.addMovement(id, dto, user.id);
  }
}
