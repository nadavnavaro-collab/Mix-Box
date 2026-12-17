import {
  type CartView,
  type CheckoutBlocker,
  CheckoutBlockerCode,
  type CheckoutLineId,
  type CheckoutValidateRequest,
  checkoutLineId,
  FulfillmentMethod,
  type FulfillmentPreview,
  PICKUP_POINT,
  type PriceChange,
} from '@mixbox/contracts';
import { deliveryFee, FREE_DELIVERY_ABOVE } from '@mixbox/pricing';

/**
 * Each line's price as the cart shows it: a loose line's `lineTotal`, a
 * box's `finalTotal`. A line hidden from this viewer has none.
 */
function currentPrices(view: CartView): Map<CheckoutLineId, number> {
  const prices = new Map<CheckoutLineId, number>();
  for (const box of view.boxes) {
    prices.set(checkoutLineId.box(box.id), box.finalTotal);
  }
  for (const item of view.items) {
    if ('lineTotal' in item) {
      prices.set(checkoutLineId.item(item.id), item.lineTotal);
    }
  }
  return prices;
}

/**
 * What differs from what the page showed. Only shown lines are compared: a
 * line the page never priced has no "was", and the total covers it anyway.
 */
export function priceChanges(
  view: CartView,
  { shownTotal, shownLines }: CheckoutValidateRequest,
): PriceChange[] {
  const now = currentPrices(view);
  const changes: PriceChange[] = shownLines.flatMap(({ id, price }) => {
    const current = now.get(id) ?? null;
    return current === price ? [] : [{ id, was: price, now: current }];
  });
  if (view.totals.finalTotal !== shownTotal) {
    changes.push({
      id: 'total',
      was: shownTotal,
      now: view.totals.finalTotal,
    });
  }
  return changes;
}

/** What holds checkout back: an empty cart, or every line with an issue. */
export function checkoutBlockers(view: CartView): CheckoutBlocker[] {
  if (view.boxes.length === 0 && view.items.length === 0) {
    return [{ code: CheckoutBlockerCode.EMPTY_CART }];
  }
  return [
    ...view.boxes
      .filter((box) => box.issues.length > 0)
      .map((box) => checkoutLineId.box(box.id)),
    ...view.items
      .filter((item) => item.issue !== null)
      .map((item) => checkoutLineId.item(item.id)),
  ].map((id) => ({ code: CheckoutBlockerCode.LINE_ISSUE, id }));
}

/** Both methods on the cart's final total, through the one fee rule. */
export function fulfillmentPreview(finalTotal: number): FulfillmentPreview {
  const option = (method: FulfillmentMethod) => {
    const fee = deliveryFee(method, finalTotal);
    return { fee, total: finalTotal + fee };
  };
  return {
    pickup: option(FulfillmentMethod.PICKUP),
    delivery: option(FulfillmentMethod.DELIVERY),
    freeDeliveryAbove: FREE_DELIVERY_ABOVE,
    pickupPoint: PICKUP_POINT,
  };
}
