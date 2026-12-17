import { BoxNoticeKind } from '@mixbox/contracts';
import { describe, expect, it } from 'vitest';
import { BOX_COPY, FULFILLMENT_COPY } from './copy';

describe('BOX_COPY.notice', () => {
  it('names the stand-in and the product it replaces', () => {
    expect(
      BOX_COPY.notice({
        kind: 'ALTERNATIVE',
        productName: 'וודקה',
        replacementName: 'מיקס מוקטיילים',
      }),
    ).toBe('מיקס מוקטיילים במקום וודקה, כי לא הצהרתם שאתם בני 18 ומעלה.');
  });

  it('explains a bottle rounded up and that the rest keeps', () => {
    expect(
      BOX_COPY.notice({ kind: 'ROUNDED_UP', productName: 'וודקה' }),
    ).toContain('אפשר לשמור לערב הבא');
  });

  it.each(Object.values(BoxNoticeKind))('has a sentence for %s', (kind) => {
    expect(BOX_COPY.notice({ kind, productName: 'קולה' })).toContain('קולה');
  });
});

// covers checkout-order-history AC10, AC11, T7: one way to name the method and write an address
describe('FULFILLMENT_COPY', () => {
  it('names each method', () => {
    expect(FULFILLMENT_COPY.method.pickup).toBe('איסוף עצמי');
    expect(FULFILLMENT_COPY.method.delivery).toBe('משלוח עד הבית');
  });

  it('writes a full address on one line', () => {
    expect(
      FULFILLMENT_COPY.addressLine({
        city: 'תל אביב',
        street: 'דיזנגוף',
        buildingNumber: '120',
        apartment: '8',
        floor: '3',
      }),
    ).toBe('דיזנגוף 120, דירה 8, קומה 3, תל אביב');
  });

  it('leaves out the parts that are missing', () => {
    expect(
      FULFILLMENT_COPY.addressLine({
        city: 'חיפה',
        street: 'הרצל',
        buildingNumber: '5',
        apartment: null,
      }),
    ).toBe('הרצל 5, חיפה');
  });
});
