import type { CheckoutValidateRequest } from '@mixbox/contracts';
import { viewerScoped } from '../../lib/query-keys';

/**
 * Under `viewerScoped` (the review's prices follow the 18+ answer) and the
 * customer, so one customer's review is never shown to the next. `round`
 * counts the refreshes after a refusal: each one is a new check, even when
 * the cart compared is the same.
 */
export const checkoutKeys = {
  all: [...viewerScoped, 'checkout'] as const,
  review: (
    customerId: string,
    shown: CheckoutValidateRequest | null,
    round = 0,
  ) => [...checkoutKeys.all, customerId, 'review', shown, round] as const,
};

/** The customer a review key belongs to. */
export const reviewCustomerOf = (key: readonly unknown[]): unknown =>
  key[checkoutKeys.all.length];
