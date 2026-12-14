import { Injectable } from '@nestjs/common';
import { Setting } from '@prisma/client';
import { PrismaService, PrismaTx } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { UpdateSettingsDto } from './dto/settings.dto';

export const SETTINGS_ID = 'default';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityLogsService,
  ) {}

  /** Returns the singleton settings row, creating it with defaults if missing. */
  async get(tx?: PrismaTx): Promise<Setting> {
    const client = tx ?? this.prisma;
    const existing = await client.setting.findUnique({ where: { id: SETTINGS_ID } });
    if (existing) return existing;
    return client.setting.upsert({ where: { id: SETTINGS_ID }, update: {}, create: { id: SETTINGS_ID } });
  }

  async update(dto: UpdateSettingsDto, userId: string): Promise<Setting> {
    await this.get();
    const settings = await this.prisma.setting.update({ where: { id: SETTINGS_ID }, data: { ...dto } });
    await this.activity.log(userId, 'SETTINGS_UPDATED', 'Setting', SETTINGS_ID, dto);
    return settings;
  }
}
