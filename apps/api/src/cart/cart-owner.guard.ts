import { AuthErrorCode } from '@mixbox/contracts';
import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AccessTokenVerifier } from '../auth/access-token-verifier';
import { authError } from '../auth/auth-errors';
import { bearerToken } from '../auth/bearer-token';
import { UsersService } from '../users/users.service';
import { cartTokenOf } from './cart-cookie';

/** Whose cart a request reaches: the customer's, or the guest's of the cookie. */
export type CartOwner =
  | { kind: 'user'; userId: string }
  /** `token` is null until the guest's first write. */
  | { kind: 'guest'; token: string | null };

export interface CartRequest extends Request {
  cartOwner?: CartOwner;
}

/**
 * The cart endpoints serve customers and guests alike. A bearer token is
 * checked exactly as `AuthGuard` checks it and never falls back to the
 * guest cart when it fails: an expired token is `TOKEN_EXPIRED`, so the web
 * app refreshes and retries instead of showing the wrong cart.
 */
@Injectable()
export class CartOwnerGuard implements CanActivate {
  constructor(
    private readonly verifier: AccessTokenVerifier,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CartRequest>();
    const token = bearerToken(request);
    if (token === null) {
      request.cartOwner = { kind: 'guest', token: cartTokenOf(request) };
      return true;
    }
    const { sub } = await this.verifier.verify(token);
    const user = await this.users.findBySupabaseId(sub);
    if (!user) throw authError(AuthErrorCode.UNAUTHENTICATED);
    request.cartOwner = { kind: 'user', userId: user.id };
    return true;
  }
}

/**
 * `@CurrentCartOwner() owner: CartOwner` behind `CartOwnerGuard`. No owner
 * means the guard is missing: an error, never somebody's cart.
 */
export const CurrentCartOwner = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CartOwner => {
    const { cartOwner } = context.switchToHttp().getRequest<CartRequest>();
    if (!cartOwner) throw authError(AuthErrorCode.UNAUTHENTICATED);
    return cartOwner;
  },
);
