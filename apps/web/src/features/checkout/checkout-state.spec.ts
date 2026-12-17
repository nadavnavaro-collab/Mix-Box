import { describe, expect, it } from 'vitest';
import {
  attemptKeyFor,
  checkoutReducer,
  type CheckoutState,
  initialCheckoutState,
} from './checkout-state';

// covers checkout-order-history AC7, AC10, T7 (S16): the steps and one key per attempt

const REQUEST = '{"method":"pickup"}';

const paying = (key = 'key-1', request = REQUEST): CheckoutState =>
  checkoutReducer(
    { ...initialCheckoutState, step: 'payment' },
    { type: 'pay', key, request },
  );

const unanswered = () =>
  checkoutReducer(paying(), {
    type: 'failed',
    failure: { kind: 'not-answered' },
  });

describe('checkoutReducer', () => {
  it('starts at the review with no attempt', () => {
    expect(initialCheckoutState).toEqual({
      step: 'review',
      attemptKey: null,
      attemptRequest: null,
      failure: null,
      unanswered: false,
    });
  });

  it('moves between steps and clears an old failure', () => {
    const failed = {
      ...initialCheckoutState,
      failure: { kind: 'refused' } as const,
    };
    expect(
      checkoutReducer(failed, { type: 'go', step: 'fulfillment' }),
    ).toEqual({
      ...initialCheckoutState,
      step: 'fulfillment',
    });
  });

  it("keeps the attempt's first key when paying again", () => {
    const retried = checkoutReducer(paying('key-1'), {
      type: 'pay',
      key: 'key-2',
      request: REQUEST,
    });
    expect(retried.attemptKey).toBe('key-1');
  });

  it('keeps the key after an answer that never came, to retry the same attempt', () => {
    expect(unanswered()).toMatchObject({
      step: 'payment',
      attemptKey: 'key-1',
      unanswered: true,
    });
  });

  it('drops the key after a refusal, so the next try is a new attempt', () => {
    const state = checkoutReducer(paying(), {
      type: 'failed',
      failure: { kind: 'refused' },
    });
    expect(state).toMatchObject({ step: 'payment', attemptKey: null });
  });

  it('goes back to the review with a new attempt when the cart changed', () => {
    const failure = { kind: 'total-changed', was: 1, now: 2 } as const;
    expect(checkoutReducer(paying(), { type: 'failed', failure })).toEqual({
      step: 'review',
      attemptKey: null,
      attemptRequest: null,
      failure,
      unanswered: false,
    });
  });

  // covers AC7 (review): leaving the payment dropped an attempt that may have placed the order
  it('keeps an unanswered attempt across the steps, to retry it unchanged', () => {
    const back = checkoutReducer(
      checkoutReducer(unanswered(), { type: 'go', step: 'fulfillment' }),
      { type: 'go', step: 'payment' },
    );
    expect(back).toMatchObject({ attemptKey: 'key-1', failure: null });
    expect(attemptKeyFor(back, REQUEST)).toBe('key-1');
    expect(
      checkoutReducer(back, { type: 'pay', key: 'key-2', request: REQUEST })
        .attemptKey,
    ).toBe('key-1');
  });

  it('starts a new attempt when the details really changed', () => {
    const changed = '{"method":"delivery"}';
    const back = checkoutReducer(unanswered(), {
      type: 'go',
      step: 'payment',
    });
    expect(attemptKeyFor(back, changed)).toBeNull();
    expect(
      checkoutReducer(back, { type: 'pay', key: 'key-2', request: changed }),
    ).toMatchObject({ attemptKey: 'key-2', attemptRequest: changed });
  });

  it('remembers an unanswered attempt for the visit, after a refusal too', () => {
    const refused = checkoutReducer(
      checkoutReducer(unanswered(), {
        type: 'pay',
        key: 'key-2',
        request: REQUEST,
      }),
      { type: 'failed', failure: { kind: 'refused' } },
    );
    expect(refused).toMatchObject({ attemptKey: null, unanswered: true });
  });

  it('has no key to reuse without an attempt', () => {
    expect(attemptKeyFor(initialCheckoutState, REQUEST)).toBeNull();
  });
});
