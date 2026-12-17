import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-client';
import { orderFailure } from './order-failure';

// covers checkout-order-history AC5, AC7, AC10, T7 (S6, S16, S17)

const refused = (code: string, body: object = {}) =>
  new ApiError(409, code, { statusCode: 409, code, message: '', ...body });

describe('orderFailure', () => {
  it.each(['CART_EMPTY', 'CART_CHANGED', 'STOCK_CHANGED'])(
    'sends a %s back to the review with a new attempt',
    (code) => {
      expect(orderFailure(refused(code))).toEqual({ kind: 'changed', code });
    },
  );

  it('keeps what the total was and is now', () => {
    expect(
      orderFailure(
        refused('TOTAL_CHANGED', { total: { was: 25980, now: 27980 } }),
      ),
    ).toEqual({ kind: 'total-changed', was: 25980, now: 27980 });
  });

  // covers AC7 (review): a key replayed with another body
  it('treats a key used with another body as a refusal of its own', () => {
    const error = new ApiError(422, 'IDEMPOTENCY_KEY_MISMATCH', {
      statusCode: 422,
      code: 'IDEMPOTENCY_KEY_MISMATCH',
      message: '',
    });
    expect(orderFailure(error)).toEqual({
      kind: 'refused',
      code: 'IDEMPOTENCY_KEY_MISMATCH',
    });
  });

  it('treats any other refusal as a refused attempt', () => {
    expect(orderFailure(new ApiError(400))).toEqual({ kind: 'refused' });
  });

  it.each([
    ['a network failure', new TypeError('Failed to fetch')],
    ['a server error', new ApiError(503)],
    ['a throttle', new ApiError(429)],
  ])(
    'treats %s as not answered: the same attempt may be retried',
    (_name, error) => {
      expect(orderFailure(error)).toEqual({ kind: 'not-answered' });
    },
  );
});
