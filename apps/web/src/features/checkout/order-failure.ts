import { OrderErrorCode } from '@mixbox/contracts';
import { ApiError } from '../../lib/api-client';

/** Refusals that mean the cart isn't what the summary showed: back to the review. */
export type ChangedCode = Exclude<
  OrderErrorCode,
  'TOTAL_CHANGED' | 'IDEMPOTENCY_KEY_MISMATCH'
>;

/**
 * Why placing the order failed, by what happens next. `changed` and
 * `total-changed` go back to the review with fresh data; `refused` stays on
 * the payment (`IDEMPOTENCY_KEY_MISMATCH`: the key was used with other
 * details). All three were answered (nothing was ordered), so the next try
 * is a new attempt. `not-answered` (no answer, a server error, a throttle)
 * may have placed the order, so the retry reuses the attempt's key and gets
 * that order back.
 */
export type OrderFailure =
  | { kind: 'changed'; code: ChangedCode }
  | { kind: 'total-changed'; was: number; now: number }
  | { kind: 'refused'; code?: typeof OrderErrorCode.IDEMPOTENCY_KEY_MISMATCH }
  | { kind: 'not-answered' };

const CHANGED_CODES: readonly string[] = [
  OrderErrorCode.CART_EMPTY,
  OrderErrorCode.CART_CHANGED,
  OrderErrorCode.STOCK_CHANGED,
];

const isChangedCode = (code: string | undefined): code is ChangedCode =>
  code !== undefined && CHANGED_CODES.includes(code);

function totalOf(body: object | undefined) {
  if (!body || !('total' in body)) return undefined;
  const total = body.total as { was?: unknown; now?: unknown } | null;
  return typeof total?.was === 'number' && typeof total.now === 'number'
    ? { was: total.was, now: total.now }
    : undefined;
}

export function orderFailure(error: unknown): OrderFailure {
  if (!(error instanceof ApiError)) return { kind: 'not-answered' };
  if (error.status === 409) {
    if (error.code === OrderErrorCode.TOTAL_CHANGED) {
      const total = totalOf(error.body);
      if (total) return { kind: 'total-changed', ...total };
    }
    if (isChangedCode(error.code)) return { kind: 'changed', code: error.code };
    return { kind: 'changed', code: OrderErrorCode.CART_CHANGED };
  }
  if (error.code === OrderErrorCode.IDEMPOTENCY_KEY_MISMATCH) {
    return { kind: 'refused', code: error.code };
  }
  if (error.status >= 500 || error.status === 429) {
    return { kind: 'not-answered' };
  }
  return { kind: 'refused' };
}

/** A failure the review step shows, not the payment step. */
export const backToReview = (failure: OrderFailure) =>
  failure.kind === 'changed' || failure.kind === 'total-changed';
