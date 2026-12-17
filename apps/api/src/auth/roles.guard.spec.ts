import { UserRole } from '@mixbox/contracts';
import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestUser } from './auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

/** Covers auth-age-gate AC5, T3: `@Roles('ADMIN')` is ready for the admin features. */
class Routes {
  @Roles(UserRole.ADMIN)
  adminOnly() {
    return null;
  }

  open() {
    return null;
  }
}

@Roles(UserRole.ADMIN)
class AdminRoutes {
  any() {
    return null;
  }

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  everyone() {
    return null;
  }
}

const userWith = (role: UserRole): RequestUser => ({
  id: 'a3e1d2c4-5b6f-4a7b-8c9d-0e1f2a3b4c5d',
  supabaseUserId: '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f',
  role,
});

function contextFor(
  target: object,
  handler: (...args: unknown[]) => unknown,
  user?: RequestUser,
) {
  return {
    getHandler: () => handler,
    getClass: () => target,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

const guard = new RolesGuard(new Reflector());

describe('RolesGuard', () => {
  it('lets an admin into an admin route', () => {
    expect(
      guard.canActivate(
        contextFor(
          Routes,
          Routes.prototype.adminOnly,
          userWith(UserRole.ADMIN),
        ),
      ),
    ).toBe(true);
  });

  it('answers 403 to a customer on an admin route', () => {
    expect(() =>
      guard.canActivate(
        contextFor(
          Routes,
          Routes.prototype.adminOnly,
          userWith(UserRole.CUSTOMER),
        ),
      ),
    ).toThrow(ForbiddenException);
  });

  it('answers 401 when no user was attached (AuthGuard missing or failed)', () => {
    expect(() =>
      guard.canActivate(contextFor(Routes, Routes.prototype.adminOnly)),
    ).toThrow(UnauthorizedException);
  });

  it('lets anyone through a route that names no role', () => {
    expect(guard.canActivate(contextFor(Routes, Routes.prototype.open))).toBe(
      true,
    );
  });

  it('reads the roles from the controller class too', () => {
    expect(() =>
      guard.canActivate(
        contextFor(
          AdminRoutes,
          AdminRoutes.prototype.any,
          userWith(UserRole.CUSTOMER),
        ),
      ),
    ).toThrow(ForbiddenException);
  });

  it('lets the route widen the class roles', () => {
    expect(
      guard.canActivate(
        contextFor(
          AdminRoutes,
          AdminRoutes.prototype.everyone,
          userWith(UserRole.CUSTOMER),
        ),
      ),
    ).toBe(true);
  });
});
