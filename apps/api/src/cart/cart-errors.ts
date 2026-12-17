import {
  CartErrorCode,
  type CartErrorResponse,
  MAX_CART_BOXES,
} from '@mixbox/contracts';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

/**
 * The whole cart would hold more of a size than is in stock. `available` is
 * what the request may still ask for, so the web app can offer it.
 */
export function stockExceeded(
  variantId: number,
  available: number,
): HttpException {
  const body: CartErrorResponse = {
    statusCode: HttpStatus.CONFLICT,
    code: CartErrorCode.STOCK_EXCEEDED,
    message:
      available > 0
        ? `Only ${available} more of size ${variantId} can be added`
        : `Size ${variantId} is out of stock`,
    variantId,
    available,
  };
  return new HttpException(body, HttpStatus.CONFLICT);
}

/** Off sale, unknown and hidden by the age rule read the same, so a hidden size isn't revealed. */
export const sizeNotAvailable = (variantId: number) =>
  new BadRequestException(`size ${variantId} is not available`);

/** Another cart's row is not found, the same as a missing one. */
export const cartRowNotFound = (what: 'item' | 'box') =>
  new NotFoundException(`Cart ${what} not found`);

export function tooManyBoxes(): HttpException {
  const body: CartErrorResponse = {
    statusCode: HttpStatus.CONFLICT,
    code: CartErrorCode.TOO_MANY_BOXES,
    message: `A cart holds at most ${MAX_CART_BOXES} boxes`,
  };
  return new HttpException(body, HttpStatus.CONFLICT);
}
