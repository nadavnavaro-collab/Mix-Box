import { FulfillmentMethod } from '@mixbox/contracts';
import { DELIVERY_FEE, deliveryFee, FREE_DELIVERY_ABOVE } from './delivery';

describe('deliveryFee (checkout-order-history AC1, T2)', () => {
  it('home delivery is 30 ₪ and free strictly above 400 ₪', () => {
    expect(DELIVERY_FEE).toBe(3000);
    expect(FREE_DELIVERY_ABOVE).toBe(40000);
  });

  it.each([
    [0, 3000],
    [35000, 3000],
    [39999, 3000],
    // S18: exactly 400 ₪ after discounts still pays; 400.01 ₪ is free
    [40000, 3000],
    [40001, 0],
    [45000, 0],
  ])('delivery on a subtotal of %i agorot costs %i', (subtotal, fee) => {
    expect(deliveryFee(FulfillmentMethod.DELIVERY, subtotal)).toBe(fee);
  });

  it.each([0, 40000, 40001, 100000])(
    'pickup is always free (subtotal %i)',
    (subtotal) => {
      expect(deliveryFee(FulfillmentMethod.PICKUP, subtotal)).toBe(0);
    },
  );

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses a subtotal that is not whole agorot ≥ 0 (%p)',
    (subtotal) => {
      expect(() => deliveryFee(FulfillmentMethod.DELIVERY, subtotal)).toThrow(
        RangeError,
      );
    },
  );
});
