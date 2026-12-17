import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@mixbox/contracts';

export const ROLES_KEY = 'mixbox:roles';

/**
 * `@Roles('ADMIN')` on a route or controller, with
 * `@UseGuards(AuthGuard, RolesGuard)`. A route's roles replace its class's.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
