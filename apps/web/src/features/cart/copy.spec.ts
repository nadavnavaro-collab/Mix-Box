import { CartIssueCode } from '@mixbox/contracts';
import { describe, expect, it } from 'vitest';
import { CART_COPY } from './copy';

// covers persistent-cart AC3, AC9, T14: every issue is said, never hidden

describe('CART_COPY.issue', () => {
  it('says how many are left for low stock', () => {
    expect(CART_COPY.issue({ code: 'low-stock', available: 2 })).toBe(
      'נשארו רק 2 במלאי',
    );
  });

  it.each(Object.values(CartIssueCode).filter((code) => code !== 'low-stock'))(
    'has a sentence for %s',
    (code) => {
      expect(
        CART_COPY.issue({ code } as Parameters<typeof CART_COPY.issue>[0]),
      ).not.toBe('');
    },
  );

  it('asks for the 18+ answer', () => {
    expect(CART_COPY.issue({ code: 'needs-age' })).toBe('דורש אישור גיל 18+');
  });
});

describe('CART_COPY.boxIssue', () => {
  it('names the product the issue is about', () => {
    expect(
      CART_COPY.boxIssue({ code: 'out-of-stock', variantId: 9 }, 'קולה'),
    ).toBe('קולה: אזל מהמלאי');
  });

  it('says the box itself is gone when no size is named', () => {
    expect(CART_COPY.boxIssue({ code: 'unavailable', variantId: null })).toBe(
      'הבוקס הזה כבר לא זמין באתר',
    );
  });

  it('keeps the issue without a name for a size the viewer may not see', () => {
    expect(CART_COPY.boxIssue({ code: 'needs-age', variantId: 40 })).toBe(
      'דורש אישור גיל 18+',
    );
  });
});
