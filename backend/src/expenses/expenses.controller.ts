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
import { MGMT, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { ApiPaginatedResponse } from '../common/dto/pagination.dto';
import { AuthUser } from '../common/types';
import { CreateExpenseDto, ExpenseEntity, ExpenseQueryDto, UpdateExpenseDto } from './dto/expense.dto';
import { ExpensesService } from './expenses.service';

@ApiTags('Expenses')
@ApiBearerAuth()
@Roles(...MGMT)
@ApiForbiddenResponse({ description: 'Mgmt only' })
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'List expenses (paginated, newest first)' })
  @ApiPaginatedResponse(ExpenseEntity)
  findAll(@Query() query: ExpenseQueryDto) {
    return this.expenses.findAll(query);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List expense categories (defaults + used)' })
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'string' }, example: ['Ingredients', 'Rent', 'Utilities'] } })
  categories() {
    return this.expenses.categories();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an expense' })
  @ApiOkResponse({ type: ExpenseEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.expenses.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create an expense' })
  @ApiCreatedResponse({ type: ExpenseEntity })
  create(@Body() dto: CreateExpenseDto, @CurrentUser() user: AuthUser) {
    return this.expenses.create(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an expense' })
  @ApiOkResponse({ type: ExpenseEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateExpenseDto, @CurrentUser() user: AuthUser) {
    return this.expenses.update(id, dto, user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an expense' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.expenses.remove(id, user.id);
  }
}
