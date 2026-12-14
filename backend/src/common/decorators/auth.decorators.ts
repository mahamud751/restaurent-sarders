import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const IS_PUBLIC_KEY = 'isPublic';
/** Marks a route as accessible without authentication. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** Restricts a route to the given roles. ADMIN always has access. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Management roles shortcut (ADMIN, MANAGER). */
export const MGMT: Role[] = [Role.ADMIN, Role.MANAGER];
