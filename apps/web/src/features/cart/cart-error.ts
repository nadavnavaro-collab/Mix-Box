import { CartErrorCode, type CartErrorResponse } from '@mixbox/contracts';
import { ApiError, hasStatus } from '../../lib/api-client';
import { CART_COPY } from './copy';

/**
 * A refused cart write in the shopper's words. The server's own message is
 * English and for developers, so the code (and `available`) decides the
 * wording here. `failed` is the fallback (an add, or a change on /cart).
 */
export function cartErrorMessage(
  error: unknown,
  failed: string = CART_COPY.errors.failed,
): string {
  const copy = CART_COPY.errors;
  if (error instanceof ApiError) {
    switch (error.code) {
      case CartErrorCode.STOCK_EXCEEDED: {
        const { available = 0 } = (error.body ??
          {}) as Partial<CartErrorResponse>;
        return available > 0 ? copy.onlyLeft(available) : copy.noneLeft;
      }
      case CartErrorCode.TOO_MANY_BOXES:
        return copy.tooManyBoxes;
    }
  }
  // Off sale, unknown and hidden by the age rule are the same 400
  return hasStatus(error, 400) ? copy.notAvailable : failed;
}
