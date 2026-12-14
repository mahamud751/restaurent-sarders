import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Public, Roles } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/types';
import { SettingsEntity, UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get restaurant settings (public)' })
  @ApiOkResponse({ type: SettingsEntity })
  get() {
    return this.settings.get();
  }

  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @Patch()
  @ApiOperation({ summary: 'Update restaurant settings (ADMIN)' })
  @ApiOkResponse({ type: SettingsEntity })
  @ApiForbiddenResponse({ description: 'ADMIN only' })
  update(@Body() dto: UpdateSettingsDto, @CurrentUser() user: AuthUser) {
    return this.settings.update(dto, user.id);
  }
}
