import { AuthErrorCode, type UserRole } from '@mixbox/contracts';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from '../users/users.service';
import { AccessTokenVerifier } from './access-token-verifier';
import { authError } from './auth-errors';
import { bearerToken } from './bearer-token';

/** Who is calling, as `@CurrentUser()` gives it: our id and role, never the token's. */
export interface RequestUser {
  /** Our `users.id`: what orders, carts and favorites point to. */
  id: string;
  role: UserRole;
  supabaseUserId: string;
}

export interface AuthenticatedRequest extends Request {
  user?: RequestUser;
}

/**
 * Every protected endpoint: the access token must verify (`TOKEN_EXPIRED`
 * makes the web app refresh), and must belong to a live local user
 * (a soft-deleted one is unknown). The role is read from our table.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly verifier: AccessTokenVerifier,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request);
    if (!token) throw authError(AuthErrorCode.UNAUTHENTICATED);

    const { sub } = await this.verifier.verify(token);
    const user = await this.users.findBySupabaseId(sub);
    if (!user) throw authError(AuthErrorCode.UNAUTHENTICATED);

    request.user = {
      id: user.id,
      role: user.role,
      supabaseUserId: user.supabaseUserId,
    };
    return true;
  }
}
