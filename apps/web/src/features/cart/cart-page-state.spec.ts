import { describe, expect, it } from 'vitest';
import {
  cartBox,
  cartWith,
  emptyCart,
  hiddenLine,
  looseCola,
} from '../../testing/cart-fixtures';
import { cartHasIssues, cartPageState } from './cart-page-state';

// covers persistent-cart AC9, T14

describe('cartPageState', () => {
  it('is loading until the first answer', () => {
    expect(cartPageState({ isPending: true, isError: false })).toEqual({
      kind: 'loading',
    });
  });

  it('is an error when the read failed', () => {
    expect(cartPageState({ isPending: false, isError: true })).toEqual({
      kind: 'error',
    });
  });

  it('is empty with no boxes and no items', () => {
    expect(
      cartPageState({ isPending: false, isError: false, data: emptyCart }),
    ).toEqual({ kind: 'empty' });
  });

  it('is ready with any line, even one hidden from this viewer', () => {
    const onlyHidden = { ...emptyCart, items: [hiddenLine] };
    expect(
      cartPageState({ isPending: false, isError: false, data: onlyHidden }),
    ).toEqual({ kind: 'ready', cart: onlyHidden });
    expect(
      cartPageState({ isPending: false, isError: false, data: cartWith() }),
    ).toEqual({ kind: 'ready', cart: cartWith() });
  });
});

describe('cartHasIssues', () => {
  it('is false when every line can be bought', () => {
    expect(cartHasIssues(cartWith())).toBe(false);
  });

  it('is true for a loose line, a hidden line or a box with an issue', () => {
    expect(
      cartHasIssues(
        cartWith({ items: [looseCola({ issue: { code: 'out-of-stock' } })] }),
      ),
    ).toBe(true);
    expect(cartHasIssues(cartWith({ items: [hiddenLine] }))).toBe(true);
    expect(
      cartHasIssues(
        cartWith({
          boxes: [
            cartBox({ issues: [{ code: 'unavailable', variantId: null }] }),
          ],
        }),
      ),
    ).toBe(true);
  });
});
