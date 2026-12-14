import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { MGMT, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { AuthUser } from '../common/types';
import { DiscountsService } from './discounts.service';
import {
  CreateDiscountDto,
  DiscountEntity,
  DiscountWithUsageEntity,
  UpdateDiscountDto,
  ValidateDiscountQueryDto,
  ValidateDiscountResponse,
} from './dto/discount.dto';

@ApiTags('Discounts')
@ApiBearerAuth()
@Controller('discounts')
export class DiscountsController {
  constructor(private readonly discounts: DiscountsService) {}

  @Roles(...MGMT)
  @Get()
  @ApiOperation({ summary: 'List discounts with usage count (Mgmt)' })
  @ApiOkResponse({ type: [DiscountWithUsageEntity] })
  findAll() {
    return this.discounts.findAll();
  }

  @Get('validate/:code')
  @ApiOperation({ summary: 'Validate a discount code against a subtotal (any staff)' })
  @ApiParam({ name: 'code', example: 'WELCOME10' })
  @ApiOkResponse({ type: ValidateDiscountResponse })
  validate(@Param('code') code: string, @Query() query: ValidateDiscountQueryDto) {
    return this.discounts.validate(code, query.subtotal ?? 0);
  }

  @Roles(...MGMT)
  @Get(':id')
  @ApiOperation({ summary: 'Get a discount (Mgmt)' })
  @ApiOkResponse({ type: DiscountWithUsageEntity })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.discounts.findOne(id);
  }

  @Roles(...MGMT)
  @Post()
  @ApiOperation({ summary: 'Create a discount (Mgmt)' })
  @ApiCreatedResponse({ type: DiscountEntity })
  @ApiConflictResponse({ description: 'Code already exists' })
  create(@Body() dto: CreateDiscountDto, @CurrentUser() user: AuthUser) {
    return this.discounts.create(dto, user.id);
  }

  @Roles(...MGMT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a discount (Mgmt)' })
  @ApiOkResponse({ type: DiscountEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDiscountDto, @CurrentUser() user: AuthUser) {
    return this.discounts.update(id, dto, user.id);
  }

  @Roles(...MGMT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a discount (Mgmt)' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.discounts.remove(id, user.id);
  }
}
