import {
  CartIssueCode,
  type CartBoxView,
  type CartItemView,
  type CartView,
  CheckoutBlockerCode,
} from '@mixbox/contracts';
import {
  checkoutBlockers,
  fulfillmentPreview,
  priceChanges,
} from './checkout-review';

const looseLine = (
  id: number,
  lineTotal: number,
  issue: CartItemView['issue'] = null,
) => ({ id, lineTotal, issue }) as CartItemView;

const box = (
  id: number,
  finalTotal: number,
  issues: CartBoxView['issues'] = [],
) => ({ id, finalTotal, issues }) as unknown as CartBoxView;

const cart = (
  boxes: CartBoxView[],
  items: CartView['items'],
  finalTotal = 0,
): CartView => ({
  boxes,
  items,
  totals: { regularTotal: finalTotal, discount: 0, finalTotal, itemCount: 1 },
});

describe('priceChanges (checkout-order-history AC3, T4)', () => {
  it('is empty when every shown price and the total are the same', () => {
    const view = cart([box(3, 9000)], [looseLine(7, 1600)], 10600);
    expect(
      priceChanges(view, {
        shownTotal: 10600,
        shownLines: [
          { id: 'item:7', price: 1600 },
          { id: 'box:3', price: 9000 },
        ],
      }),
    ).toEqual([]);
  });

  it('lists a line whose price changed, and the total', () => {
    const view = cart([box(3, 9500)], [looseLine(7, 1600)], 11100);
    expect(
      priceChanges(view, {
        shownTotal: 10600,
        shownLines: [
          { id: 'item:7', price: 1600 },
          { id: 'box:3', price: 9000 },
        ],
      }),
    ).toEqual([
      { id: 'box:3', was: 9000, now: 9500 },
      { id: 'total', was: 10600, now: 11100 },
    ]);
  });

  it('a shown line that is gone, or hidden from this viewer, is now null (S4)', () => {
    const hidden = {
      id: 8,
      variantId: 1,
      quantity: 1,
      issue: { code: CartIssueCode.NEEDS_AGE },
    } as const;
    const view = cart([], [hidden], 0);
    expect(
      priceChanges(view, {
        shownTotal: 0,
        shownLines: [
          { id: 'item:8', price: 1200 },
          { id: 'box:4', price: 9000 },
        ],
      }),
    ).toEqual([
      { id: 'item:8', was: 1200, now: null },
      { id: 'box:4', was: 9000, now: null },
    ]);
  });

  it('a line that wasn’t shown is not a change (the total still says it)', () => {
    const view = cart([], [looseLine(7, 1600)], 1600);
    expect(priceChanges(view, { shownTotal: 1600, shownLines: [] })).toEqual(
      [],
    );
  });
});

describe('checkoutBlockers (checkout-order-history AC3, T4)', () => {
  it('an empty cart can’t check out', () => {
    expect(checkoutBlockers(cart([], []))).toEqual([
      { code: CheckoutBlockerCode.EMPTY_CART },
    ]);
  });

  it('names each loose line and box with an issue, boxes first as the cart shows them', () => {
    const view = cart(
      [
        box(1, 9000),
        box(2, 9000, [{ variantId: 5, code: CartIssueCode.OUT_OF_STOCK }]),
      ],
      [
        looseLine(7, 1600),
        looseLine(8, 1600, { code: CartIssueCode.LOW_STOCK, available: 1 }),
      ],
    );
    expect(checkoutBlockers(view)).toEqual([
      { code: CheckoutBlockerCode.LINE_ISSUE, id: 'box:2' },
      { code: CheckoutBlockerCode.LINE_ISSUE, id: 'item:8' },
    ]);
  });

  it('a cart without issues has no blockers', () => {
    expect(checkoutBlockers(cart([box(1, 9000)], [looseLine(7, 1)]))).toEqual(
      [],
    );
  });
});

describe('fulfillmentPreview (checkout-order-history AC1, AC3, T4)', () => {
  it('previews both methods on the cart’s final total (S18)', () => {
    expect(fulfillmentPreview(40000)).toEqual({
      pickup: { fee: 0, total: 40000 },
      delivery: { fee: 3000, total: 43000 },
      freeDeliveryAbove: 40000,
      pickupPoint: 'אלנבי 105, תל אביב',
    });
    expect(fulfillmentPreview(40001).delivery).toEqual({
      fee: 0,
      total: 40001,
    });
  });
});
