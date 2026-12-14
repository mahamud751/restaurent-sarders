import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional } from 'class-validator';

export class DateRangeQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-01T00:00:00.000Z',
    description: 'Range start (ISO-8601 or YYYY-MM-DD). Default: today 00:00 (server time)',
  })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-14T23:59:59.999Z',
    description: 'Range end (ISO-8601 or YYYY-MM-DD = end of that day). Default: now',
  })
  @IsOptional()
  @IsISO8601()
  to?: string;
}
