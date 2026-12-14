import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma, Role } from '@prisma/client';

/** Prisma select used for every user response (pin is selected only to compute `hasPin`). */
export const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  avatar: true,
  isActive: true,
  pin: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export class UserEntity {
  @ApiProperty({ format: 'uuid', example: '3f1c6e0a-8c1d-4b8e-9a51-2f0d7f6c9a11' }) id: string;
  @ApiProperty({ example: 'Casey Cashier' }) name: string;
  @ApiProperty({ example: 'cashier@pos.com' }) email: string;
  @ApiProperty({ enum: Role, example: Role.CASHIER }) role: Role;
  @ApiPropertyOptional({ example: '+1 555 0100', nullable: true }) phone: string | null;
  @ApiPropertyOptional({ example: 'http://localhost:4000/uploads/avatar.jpg', nullable: true }) avatar: string | null;
  @ApiProperty({ example: true }) isActive: boolean;
  @ApiProperty({ example: true, description: 'Whether the user has a quick-login PIN' }) hasPin: boolean;
  @ApiPropertyOptional({ example: '2026-12-14T09:00:00.000Z', nullable: true }) lastLoginAt: Date | null;
  @ApiProperty({ example: '2026-10-01T09:00:00.000Z' }) createdAt: Date;
}

export class UserStats {
  @ApiProperty({ example: 152 }) ordersCount: number;
  @ApiProperty({ example: 8450.75 }) salesTotal: number;
}

export class UserWithStatsEntity extends UserEntity {
  @ApiProperty({ type: UserStats }) stats: UserStats;
}

export class UserRef {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Casey Cashier' }) name: string;
}
