import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { ApiPaginatedResponse } from '../common/dto/pagination.dto';
import { AuthUser } from '../common/types';
import {
  AddOrderItemsDto,
  CancelOrderDto,
  CreateOrderDto,
  OrderQueryDto,
  PaymentInputDto,
  RefundOrderDto,
  UpdateOrderDto,
  UpdateOrderItemDto,
  UpdateOrderStatusDto,
} from './dto/order.dto';
import { OrderEntity } from './entities/order.entity';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List orders (paginated, newest first). `status` may be comma-separated' })
  @ApiPaginatedResponse(OrderEntity)
  findAll(@Query() query: OrderQueryDto) {
    return this.orders.findAll(query);
  }

  @Get('active')
  @ApiOperation({ summary: 'Active orders (PENDING, PREPARING, READY, SERVED)' })
  @ApiOkResponse({ type: [OrderEntity] })
  findActive() {
    return this.orders.findActive();
  }

  @Get('kitchen')
  @ApiOperation({ summary: 'Kitchen display orders (PENDING, PREPARING, READY), oldest first' })
  @ApiOkResponse({ type: [OrderEntity] })
  findKitchen() {
    return this.orders.findKitchen();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an order' })
  @ApiOkResponse({ type: OrderEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.orders.findOne(id);
  }

  @Roles(...MGMT, Role.CASHIER, Role.WAITER)
  @Post()
  @ApiOperation({ summary: 'Create an order (server computes all totals). Optional pay-now `payment`' })
  @ApiCreatedResponse({ type: OrderEntity })
  @ApiBadRequestResponse({ description: 'Invalid items, unavailable item, invalid discount, etc.' })
  @ApiForbiddenResponse({ description: 'KITCHEN cannot create orders' })
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.create(dto, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update notes/guests/customer/table/discount and recalculate totals' })
  @ApiOkResponse({ type: OrderEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.update(id, dto, user);
  }

  @Post(':id/items')
  @ApiOperation({ summary: 'Append items to an order and recalculate' })
  @ApiCreatedResponse({ type: OrderEntity })
  addItems(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AddOrderItemsDto, @CurrentUser() user: AuthUser) {
    return this.orders.addItems(id, dto, user);
  }

  @Patch(':id/items/:itemId')
  @ApiOperation({ summary: 'Update an order item (quantity, notes, status)' })
  @ApiOkResponse({ type: OrderEntity })
  updateItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateOrderItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orders.updateItem(id, itemId, dto, user);
  }

  @Delete(':id/items/:itemId')
  @ApiOperation({ summary: 'Remove an order item and recalculate' })
  @ApiOkResponse({ type: OrderEntity })
  removeItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orders.removeItem(id, itemId, user);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change order status (cascades PREPARING/READY/SERVED to items)' })
  @ApiOkResponse({ type: OrderEntity })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orders.updateStatus(id, dto.status, user);
  }

  @Roles(...MGMT, Role.CASHIER, Role.WAITER)
  @Post(':id/payments')
  @ApiOperation({ summary: 'Record a payment; returns the updated order' })
  @ApiCreatedResponse({ type: OrderEntity })
  @ApiBadRequestResponse({ description: 'Order cancelled, refunded or already paid' })
  addPayment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentInputDto, @CurrentUser() user: AuthUser) {
    return this.orders.addPayment(id, dto, user);
  }

  @Roles(...MGMT, Role.CASHIER)
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an order (Mgmt, CASHIER)' })
  @ApiOkResponse({ type: OrderEntity })
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.cancel(id, dto, user);
  }

  @Roles(...MGMT)
  @Post(':id/refund')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refund an order – marks paymentStatus=REFUNDED (Mgmt)' })
  @ApiOkResponse({ type: OrderEntity })
  refund(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RefundOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.refund(id, dto, user);
  }
}
