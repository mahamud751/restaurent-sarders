import { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export const MGMT_ROLES: Role[] = [Role.ADMIN, Role.MANAGER];

export function isMgmt(user: Pick<AuthUser, 'role'> | undefined | null): boolean {
  return !!user && MGMT_ROLES.includes(user.role);
}
