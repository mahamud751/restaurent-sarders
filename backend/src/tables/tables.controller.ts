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
import { AuthUser } from '../common/types';
import { CreateTableDto, TableEntity, TableQueryDto, TableStatusDto, UpdateTableDto } from './dto/table.dto';
import { TablesService } from './tables.service';

@ApiTags('Tables')
@ApiBearerAuth()
@Controller('tables')
export class TablesController {
  constructor(private readonly tables: TablesService) {}

  @Get()
  @ApiOperation({ summary: 'List tables with their active order summary' })
  @ApiOkResponse({ type: [TableEntity] })
  findAll(@Query() query: TableQueryDto) {
    return this.tables.findAll(query);
  }

  @Get('areas')
  @ApiOperation({ summary: 'List distinct table areas' })
  @ApiOkResponse({ type: [String], schema: { type: 'array', items: { type: 'string' }, example: ['Main Hall', 'Terrace', 'VIP'] } })
  areas() {
    return this.tables.areas();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a table' })
  @ApiOkResponse({ type: TableEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.tables.findOne(id);
  }

  @Roles(...MGMT)
  @Post()
  @ApiOperation({ summary: 'Create a table (Mgmt)' })
  @ApiCreatedResponse({ type: TableEntity })
  @ApiConflictResponse({ description: 'Name already exists' })
  create(@Body() dto: CreateTableDto, @CurrentUser() user: AuthUser) {
    return this.tables.create(dto, user.id);
  }

  @Roles(...MGMT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a table (Mgmt)' })
  @ApiOkResponse({ type: TableEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTableDto, @CurrentUser() user: AuthUser) {
    return this.tables.update(id, dto, user.id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change table status (any staff)' })
  @ApiOkResponse({ type: TableEntity })
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: TableStatusDto, @CurrentUser() user: AuthUser) {
    return this.tables.setStatus(id, dto.status, user.id);
  }

  @Roles(...MGMT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a table (Mgmt). 409 if it has an active order' })
  @ApiOkResponse({ type: MessageResponse })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.tables.remove(id, user.id);
  }
}
