import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest, RequestUser } from './auth.guard';
import { bearerToken } from './bearer-token';

/**
 * `@CurrentUser() user: RequestUser` on a route behind `AuthGuard`. No user
 * here means the guard is missing: a 401, never an anonymous pass.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestUser => {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) throw new UnauthorizedException();
    return user;
  },
);

/** `@AccessToken() token: string`: the verified Bearer token, for Supabase's signOut. */
export const AccessToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const token = bearerToken(context.switchToHttp().getRequest());
    if (!token) throw new UnauthorizedException();
    return token;
  },
);
