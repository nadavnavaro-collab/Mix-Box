import type { CartView, CreateOrderRequest } from '@mixbox/contracts';
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { cartKeys } from '../cart/query-keys';
import { catalogKeys } from '../catalog/query-keys';
import { ordersKeys } from '../orders/query-keys';
import { checkoutApi } from './api';
import { checkoutKeys, reviewCustomerOf } from './query-keys';
import { isEmptyCart, shownCart } from './shown-cart';

/** The cart, under the cart feature's own key: one cache for both pages. */
function useShownCart() {
  return useQuery({
    queryKey: cartKeys.cart(),
    queryFn: ({ signal }) => checkoutApi.cart({ signal }),
  });
}

/** The cart the customer last saw, and how many refreshes led to it. */
type Seen = { customerId: string; cart: CartView; round: number };

/**
 * The cart as the customer saw it, and the server's check of it. The check
 * waits for a cart read in flight (after login the server has just joined
 * the guest cart in), so it compares with the cart about to be shown.
 *
 * That first cart is then kept for the visit: a later cart read never
 * changes the check, so the summary doesn't shift under the customer.
 * `refresh` (after a refusal) checks again against the cart the review
 * showed last, so `changes` says what really changed since, and the last
 * answer stays on screen meanwhile: the steps, their failure and what was
 * typed are never unmounted by it.
 */
export function useCheckoutReview(customerId: string) {
  const queryClient = useQueryClient();
  const cart = useShownCart();
  const [pinned, setPinned] = useState<Seen | null>(null);
  const settled = cart.isFetching ? undefined : cart.data;
  const seen =
    pinned?.customerId === customerId
      ? pinned
      : settled && !isEmptyCart(settled)
        ? { customerId, cart: settled, round: 0 }
        : null;
  // Kept from this render on (React's "state from the previous render" pattern)
  if (seen !== null && seen !== pinned) setPinned(seen);

  const shown = seen ? shownCart(seen.cart) : null;
  const review = useQuery({
    queryKey: checkoutKeys.review(customerId, shown, seen?.round),
    queryFn: shown ? () => checkoutApi.validate(shown) : skipToken,
    staleTime: Infinity,
    gcTime: 0,
    // The last answer stays while the next is on its way, for this customer only
    placeholderData: (previous, previousQuery) =>
      previousQuery && reviewCustomerOf(previousQuery.queryKey) === customerId
        ? previous
        : undefined,
  });

  /** After a refusal: check again what the review showed, and read the cart for the rest of the app. */
  const refresh = () => {
    const last = review.data?.cart;
    setPinned((current) =>
      current && last
        ? { ...current, cart: last, round: current.round + 1 }
        : current,
    );
    void queryClient.invalidateQueries({ queryKey: cartKeys.all });
  };

  return { cart, review, seen: seen?.cart ?? null, refresh };
}

/** Everything the order touches: the cart (now empty), stock and the history. */
export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      request,
      idempotencyKey,
    }: {
      request: CreateOrderRequest;
      idempotencyKey: string;
    }) => checkoutApi.placeOrder(request, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.all });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      void queryClient.invalidateQueries({ queryKey: ordersKeys.all });
    },
  });
}
