import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/auth.decorators';
import { ApiPaginatedResponse } from '../common/dto/pagination.dto';
import { ActivityLogsService } from './activity-logs.service';
import { ActivityLogQueryDto } from './dto/activity-log-query.dto';
import { ActivityLogEntity } from './entities/activity-log.entity';

@ApiTags('Activity Logs')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@ApiForbiddenResponse({ description: 'ADMIN only' })
@Controller('activity-logs')
export class ActivityLogsController {
  constructor(private readonly service: ActivityLogsService) {}

  @Get()
  @ApiOperation({ summary: 'List activity logs (paginated, newest first)' })
  @ApiPaginatedResponse(ActivityLogEntity)
  findAll(@Query() query: ActivityLogQueryDto) {
    return this.service.findAll(query);
  }
}
