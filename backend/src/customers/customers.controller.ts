import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { MGMT, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { ApiPaginatedResponse } from '../common/dto/pagination.dto';
import { AuthUser } from '../common/types';
import { CustomersService } from './customers.service';
import {
  CreateCustomerDto,
  CustomerDetailEntity,
  CustomerEntity,
  CustomerQueryDto,
  UpdateCustomerDto,
} from './dto/customer.dto';

@ApiTags('Customers')
@ApiBearerAuth()
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @ApiOperation({ summary: 'List customers (paginated)' })
  @ApiPaginatedResponse(CustomerEntity)
  findAll(@Query() query: CustomerQueryDto) {
    return this.customers.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a customer with their last 20 orders' })
  @ApiOkResponse({ type: CustomerDetailEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.customers.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a customer' })
  @ApiCreatedResponse({ type: CustomerEntity })
  @ApiConflictResponse({ description: 'Phone already exists' })
  create(@Body() dto: CreateCustomerDto, @CurrentUser() user: AuthUser) {
    return this.customers.create(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a customer (loyaltyPoints: Mgmt only)' })
  @ApiOkResponse({ type: CustomerEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCustomerDto, @CurrentUser() user: AuthUser) {
    return this.customers.update(id, dto, user);
  }

  @Roles(...MGMT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a customer (Mgmt)' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.customers.remove(id, user.id);
  }
}
