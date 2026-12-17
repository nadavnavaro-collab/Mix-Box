import type {
  CartView,
  CheckoutValidateResponse,
  OrderView,
} from '@mixbox/contracts';
import { CheckoutBlockerCode } from '@mixbox/contracts';
import { isEmptyCart } from './shown-cart';

type Read<T> = { isPending: boolean; isError: boolean; data?: T };

export type CheckoutPageState =
  | { kind: 'placed'; order: OrderView }
  | { kind: 'loading' }
  | { kind: 'cart-error' }
  | { kind: 'review-error' }
  | { kind: 'empty' }
  | { kind: 'ready'; review: CheckoutValidateResponse; shown: CartView };

/**
 * What /checkout shows. A placed order wins: the cart is empty right after
 * it, and the confirmation must not turn into "the cart is empty".
 */
export function checkoutPageState({
  placed,
  cart,
  review,
  seen = null,
}: {
  placed?: OrderView;
  cart: Read<CartView>;
  review: Read<CheckoutValidateResponse>;
  /** The cart the review compared with: what the customer last saw. */
  seen?: CartView | null;
}): CheckoutPageState {
  if (placed) return { kind: 'placed', order: placed };
  if (cart.isError) return { kind: 'cart-error' };
  if (cart.isPending || !cart.data) return { kind: 'loading' };
  if (isEmptyCart(cart.data)) return { kind: 'empty' };
  if (review.isError) return { kind: 'review-error' };
  if (review.isPending || !review.data) return { kind: 'loading' };
  const emptied = review.data.blockers.some(
    (blocker) => blocker.code === CheckoutBlockerCode.EMPTY_CART,
  );
  if (emptied) return { kind: 'empty' };
  return { kind: 'ready', review: review.data, shown: seen ?? cart.data };
}
