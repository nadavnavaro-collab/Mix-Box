import {
  type CheckoutBlocker,
  OrderErrorCode,
  type OrderErrorResponse,
} from '@mixbox/contracts';
import { HttpException, HttpStatus } from '@nestjs/common';

function conflict(body: Omit<OrderErrorResponse, 'statusCode'>): HttpException {
  return new HttpException(
    { statusCode: HttpStatus.CONFLICT, ...body },
    HttpStatus.CONFLICT,
  );
}

export const cartEmpty = () =>
  conflict({ code: OrderErrorCode.CART_EMPTY, message: 'The cart is empty' });

export const cartChanged = (blockers: CheckoutBlocker[]) =>
  conflict({
    code: OrderErrorCode.CART_CHANGED,
    message: 'Some lines in the cart need attention',
    blockers,
  });

export const totalChanged = (was: number, now: number) =>
  conflict({
    code: OrderErrorCode.TOTAL_CHANGED,
    message: 'The total changed since the summary',
    total: { was, now },
  });

export const stockChanged = (variantId: number) =>
  conflict({
    code: OrderErrorCode.STOCK_CHANGED,
    message: `Size ${variantId} ran out`,
    variantId,
  });

/** A 422: the key's order was placed with another body; nothing about it is said. */
export const idempotencyKeyMismatch = () =>
  new HttpException(
    {
      statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      code: OrderErrorCode.IDEMPOTENCY_KEY_MISMATCH,
      message: 'This Idempotency-Key was used with another request',
    } satisfies OrderErrorResponse,
    HttpStatus.UNPROCESSABLE_ENTITY,
  );
