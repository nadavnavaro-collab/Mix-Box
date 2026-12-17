import { describe, expect, it } from 'vitest';
import { cartWith, emptyCart } from '../../testing/cart-fixtures';
import { orderView, reviewOf } from '../../testing/checkout-fixtures';
import { checkoutPageState } from './checkout-page-state';

// covers checkout-order-history AC10, T7: one state per screen

const loaded = { isPending: false, isError: false, isFetching: false };
const query = <T>(
  data: T | undefined,
  fields: Partial<typeof loaded> = {},
) => ({
  ...loaded,
  data,
  ...fields,
});

describe('checkoutPageState', () => {
  it('shows a placed order whatever the cart is now', () => {
    const order = orderView();
    expect(
      checkoutPageState({
        placed: order,
        cart: query(emptyCart),
        review: query(undefined),
      }),
    ).toEqual({ kind: 'placed', order });
  });

  it('waits for the cart, then for the review', () => {
    expect(
      checkoutPageState({
        cart: query(undefined, { isPending: true }),
        review: query(undefined, { isPending: true }),
      }).kind,
    ).toBe('loading');
    expect(
      checkoutPageState({
        cart: query(cartWith()),
        review: query(undefined, { isPending: true }),
      }).kind,
    ).toBe('loading');
  });

  it('is empty for an empty cart, or one the review found empty', () => {
    expect(
      checkoutPageState({
        cart: query(emptyCart),
        review: query(undefined, { isPending: true }),
      }).kind,
    ).toBe('empty');
    expect(
      checkoutPageState({
        cart: query(cartWith()),
        review: query(
          reviewOf({ blockers: [{ code: 'EMPTY_CART' }], canCheckout: false }),
        ),
      }).kind,
    ).toBe('empty');
  });

  it('fails when either read fails', () => {
    expect(
      checkoutPageState({
        cart: query(undefined, { isError: true }),
        review: query(undefined),
      }).kind,
    ).toBe('cart-error');
    expect(
      checkoutPageState({
        cart: query(cartWith()),
        review: query(undefined, { isError: true }),
      }).kind,
    ).toBe('review-error');
  });

  it('is ready with the review and the cart that was shown', () => {
    const review = reviewOf();
    expect(
      checkoutPageState({ cart: query(cartWith()), review: query(review) }),
    ).toEqual({ kind: 'ready', review, shown: cartWith() });
  });

  it('names the lines from the cart the review compared with, not the cart read again', () => {
    const review = reviewOf();
    const seen = cartWith({ items: [] });
    expect(
      checkoutPageState({
        cart: query(cartWith()),
        review: query(review),
        seen,
      }),
    ).toEqual({ kind: 'ready', review, shown: seen });
  });
});
