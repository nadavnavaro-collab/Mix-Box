import { type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { ThrottlerOptions } from '@nestjs/throttler';
import type { Request } from 'express';
import { bearerToken } from '../auth/bearer-token';
import { cartTokenOf } from './cart-cookie';

const HOUR = 60 * 60_000;

/** Per client IP: each cookie-less add opens a new guest cart row. */
export const NEW_GUEST_CARTS_PER_HOUR = 20;

const OPENS_GUEST_CART = 'cart:opens-guest-cart';

/**
 * Marks a write that opens a cart when it has none (an add). The
 * `newGuestCart` window counts it only for a guest without a cart cookie.
 */
export const OpensGuestCart = () => SetMetadata(OPENS_GUEST_CART, true);

function opensNewGuestCart(context: ExecutionContext): boolean {
  const marked: unknown = Reflect.getMetadata(
    OPENS_GUEST_CART,
    context.getHandler(),
  );
  const request = context.switchToHttp().getRequest<Request>();
  return (
    marked === true &&
    bearerToken(request) === null &&
    cartTokenOf(request) === null
  );
}

/**
 * A named window in `THROTTLERS`, skipped everywhere except a marked write
 * from a guest without a cookie, so it never touches other routes.
 */
export const NEW_GUEST_CART_THROTTLER: ThrottlerOptions = {
  name: 'newGuestCart',
  ttl: HOUR,
  limit: NEW_GUEST_CARTS_PER_HOUR,
  skipIf: (context) => !opensNewGuestCart(context),
  // One budget for every marked route: by default the key is per handler
  generateKey: (_context, tracker, name) => `${name}:${tracker}`,
};
