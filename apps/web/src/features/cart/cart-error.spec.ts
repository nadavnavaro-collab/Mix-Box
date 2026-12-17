import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-client';
import { cartErrorMessage } from './cart-error';

// covers persistent-cart AC4, AC5, AC9, T13: the refusal in the shopper's words

const stockExceeded = (available: number) =>
  new ApiError(409, 'STOCK_EXCEEDED', {
    statusCode: 409,
    code: 'STOCK_EXCEEDED',
    message: 'Only some more',
    variantId: 3,
    available,
  });

describe('cartErrorMessage', () => {
  it('says how many are left when the cart would pass the stock', () => {
    expect(cartErrorMessage(stockExceeded(2))).toBe('נשארו רק 2 במלאי');
    expect(cartErrorMessage(stockExceeded(1))).toBe('נשארה רק יחידה אחת במלאי');
  });

  it('says it is sold out when none are left to add', () => {
    expect(cartErrorMessage(stockExceeded(0))).toBe('אין עוד מהמוצר הזה במלאי');
  });

  it('names the box limit', () => {
    expect(cartErrorMessage(new ApiError(409, 'TOO_MANY_BOXES'))).toBe(
      'אפשר להחזיק עד 10 בוקסים בסל',
    );
  });

  it('says a refused size is not available (off sale or 18+ read the same)', () => {
    expect(cartErrorMessage(new ApiError(400))).toBe(
      'המוצר לא זמין כרגע להוספה',
    );
  });

  it('asks to try again for anything else', () => {
    expect(cartErrorMessage(new ApiError(503))).toBe(
      'לא הצלחנו להוסיף לסל. נסו שוב.',
    );
    expect(cartErrorMessage(new TypeError('Failed to fetch'))).toBe(
      'לא הצלחנו להוסיף לסל. נסו שוב.',
    );
  });
});
