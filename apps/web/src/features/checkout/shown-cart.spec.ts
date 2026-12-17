import { describe, expect, it } from 'vitest';
import {
  cartBox,
  cartWith,
  emptyCart,
  hiddenLine,
  looseCola,
} from '../../testing/cart-fixtures';
import { isEmptyCart, shownCart } from './shown-cart';

// covers checkout-order-history AC3, AC10, T7: validate gets what the page showed

describe('shownCart', () => {
  it('sends every box by its final total and every loose line by its line total', () => {
    expect(
      shownCart(cartWith({ boxes: [cartBox()], items: [looseCola()] })),
    ).toEqual({
      shownTotal: 22980,
      shownLines: [
        { id: 'box:21', price: 18000 },
        { id: 'item:11', price: 4980 },
      ],
    });
  });

  it('leaves out a hidden line, which has no price to compare', () => {
    expect(
      shownCart(cartWith({ boxes: [], items: [hiddenLine] })).shownLines,
    ).toEqual([]);
  });
});

describe('isEmptyCart', () => {
  it('is empty with no box and no line, hidden ones included', () => {
    expect(isEmptyCart(emptyCart)).toBe(true);
    expect(isEmptyCart(cartWith({ boxes: [], items: [hiddenLine] }))).toBe(
      false,
    );
  });
});
