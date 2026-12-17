import { describe, expect, it } from 'vitest';
import {
  cartBox,
  cartWith,
  hiddenLine,
  looseCola,
} from '../../testing/cart-fixtures';
import { reviewRows, lineName } from './review-lines';

// covers checkout-order-history AC3, AC10, T7: the review names each line as the cart does

const names = {
  customBox: 'בוקס בהתאמה אישית',
  hiddenItem: 'מוצר שדורש אישור גיל',
};

describe('reviewRows', () => {
  it('lists boxes first, then loose lines, each with what it costs', () => {
    expect(
      reviewRows(
        cartWith({
          boxes: [
            cartBox(),
            cartBox({ id: 22, readyMade: null, finalTotal: 9000 }),
          ],
          items: [looseCola(), hiddenLine],
        }),
        names,
      ),
    ).toEqual([
      {
        id: 'box:21',
        name: 'פרה־גיים',
        detail: { participants: 4 },
        total: 18000,
      },
      {
        id: 'box:22',
        name: 'בוקס בהתאמה אישית',
        detail: { participants: 4 },
        total: 9000,
      },
      {
        id: 'item:11',
        name: 'קולה',
        detail: { size: '6×330 מ״ל', quantity: 2 },
        total: 4980,
      },
      {
        id: 'item:12',
        name: 'מוצר שדורש אישור גיל',
        detail: { quantity: 1 },
        total: null,
      },
    ]);
  });
});

describe('lineName', () => {
  it('finds a line by its checkout id', () => {
    expect(lineName(cartWith(), 'item:11', names)).toBe('קולה');
    expect(lineName(cartWith(), 'box:21', names)).toBe('פרה־גיים');
  });

  it('has no name for a line that is not there', () => {
    expect(lineName(cartWith(), 'item:99', names)).toBeUndefined();
  });
});
