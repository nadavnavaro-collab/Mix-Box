import { backToReview, type OrderFailure } from './order-failure';

export const CHECKOUT_STEPS = [
  'review',
  'fulfillment',
  'summary',
  'payment',
] as const;
export type CheckoutStep = (typeof CHECKOUT_STEPS)[number];

export type CheckoutState = {
  step: CheckoutStep;
  /**
   * The payment attempt's Idempotency-Key: made at the first "pay", reused by
   * every retry of the same attempt, dropped once the attempt is over (the
   * server answered with a refusal). An attempt that got no answer may have
   * placed the order, so its key survives moving between the steps, and is
   * replaced only when the details sent really change.
   */
  attemptKey: string | null;
  /** The request body the attempt's key was sent with. */
  attemptRequest: string | null;
  /** Why the last payment failed; shown until the customer moves on. */
  failure: OrderFailure | null;
  /** A payment in this visit got no answer: it may have placed the order. */
  unanswered: boolean;
};

export type CheckoutAction =
  | { type: 'go'; step: CheckoutStep }
  /** `key` is used only when no attempt with this `request` is open. */
  | { type: 'pay'; key: string; request: string }
  | { type: 'failed'; failure: OrderFailure };

export const initialCheckoutState: CheckoutState = {
  step: 'review',
  attemptKey: null,
  attemptRequest: null,
  failure: null,
  unanswered: false,
};

/** The open attempt's key, when `request` is what that attempt sent; null for a new attempt. */
export const attemptKeyFor = (
  state: CheckoutState,
  request: string,
): string | null =>
  state.attemptRequest === request ? state.attemptKey : null;

export function checkoutReducer(
  state: CheckoutState,
  action: CheckoutAction,
): CheckoutState {
  switch (action.type) {
    case 'go':
      return { ...state, step: action.step, failure: null };
    case 'pay':
      return {
        ...state,
        attemptKey: attemptKeyFor(state, action.request) ?? action.key,
        attemptRequest: action.request,
        failure: null,
      };
    case 'failed': {
      const { failure } = action;
      if (failure.kind === 'not-answered') {
        return { ...state, failure, unanswered: true };
      }
      const ended = { ...state, attemptKey: null, attemptRequest: null };
      if (backToReview(failure)) return { ...ended, step: 'review', failure };
      return { ...ended, failure };
    }
  }
}
