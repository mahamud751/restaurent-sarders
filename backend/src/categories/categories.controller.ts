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
import { MGMT, Public, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessageResponse } from '../common/dto/common-responses.dto';
import { AuthUser } from '../common/types';
import { CategoriesService } from './categories.service';
import { CategoryEntity, CategoryQueryDto, CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List menu categories (public)' })
  @ApiOkResponse({ type: [CategoryEntity] })
  findAll(@Query() query: CategoryQueryDto) {
    return this.categories.findAll(query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a category (public)' })
  @ApiOkResponse({ type: CategoryEntity })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.findOne(id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Post()
  @ApiOperation({ summary: 'Create a category (Mgmt)' })
  @ApiCreatedResponse({ type: CategoryEntity })
  @ApiConflictResponse({ description: 'Name already exists' })
  create(@Body() dto: CreateCategoryDto, @CurrentUser() user: AuthUser) {
    return this.categories.create(dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a category (Mgmt)' })
  @ApiOkResponse({ type: CategoryEntity })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto, @CurrentUser() user: AuthUser) {
    return this.categories.update(id, dto, user.id);
  }

  @ApiBearerAuth()
  @Roles(...MGMT)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a category (Mgmt). 409 if it still has items' })
  @ApiOkResponse({ type: MessageResponse })
  @ApiConflictResponse({ description: 'Category has menu items' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.categories.remove(id, user.id);
  }
}
