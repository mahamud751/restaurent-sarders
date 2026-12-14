import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';

export class ActivityLogUser {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Alex Admin' }) name: string;
  @ApiProperty({ enum: Role, example: Role.ADMIN }) role: Role;
}

export class ActivityLogEntity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) userId: string | null;
  @ApiProperty({ example: 'ORDER_CREATED' }) action: string;
  @ApiProperty({ example: 'Order' }) entity: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) entityId: string | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true, nullable: true, example: { orderNumber: 1024, total: 21 } })
  details: unknown;
  @ApiProperty({ example: '2026-12-14T10:00:00.000Z' }) createdAt: Date;
  @ApiPropertyOptional({ type: ActivityLogUser, nullable: true }) user: ActivityLogUser | null;
}
