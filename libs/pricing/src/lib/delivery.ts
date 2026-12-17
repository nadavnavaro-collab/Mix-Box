import { FulfillmentMethod } from '@mixbox/contracts';

/** Home delivery, in agorot. */
export const DELIVERY_FEE = 3000;

/**
 * Delivery is free when the cart's subtotal after box discounts, without the
 * fee, is strictly greater than this: 400.00 ₪ pays, 400.01 ₪ doesn't.
 */
export const FREE_DELIVERY_ABOVE = 40000;

/** The fee for the method, in agorot; the one rule the API and the web app share. */
export function deliveryFee(
  method: FulfillmentMethod,
  subtotalAfterDiscounts: number,
): number {
  if (
    !Number.isSafeInteger(subtotalAfterDiscounts) ||
    subtotalAfterDiscounts < 0
  ) {
    throw new RangeError(
      `A subtotal is whole agorot, 0 or more; got ${subtotalAfterDiscounts}`,
    );
  }
  if (method === FulfillmentMethod.PICKUP) return 0;
  return subtotalAfterDiscounts > FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
}
