import { describe, expect, it } from 'vitest';
import {
  emptyFulfillment,
  type FulfillmentValues,
  prefillFulfillment,
  toCreateOrderRequest,
  validateFulfillment,
} from './fulfillment-form';

// covers checkout-order-history AC4, AC6, AC10, T7 (S10, S11, S12)

const delivery = (
  fields: Partial<FulfillmentValues> = {},
): FulfillmentValues => ({
  ...emptyFulfillment,
  method: 'delivery',
  city: 'תל אביב',
  street: 'דיזנגוף',
  buildingNumber: '120',
  phone: '050-1234567',
  ...fields,
});

describe('prefillFulfillment', () => {
  it('starts with pickup and the profile phone and address', () => {
    expect(
      prefillFulfillment({
        phone: '0501234567',
        address: { city: 'חיפה', street: 'הרצל', buildingNumber: '5' },
        marketingConsent: false,
      }),
    ).toEqual({
      ...emptyFulfillment,
      method: 'pickup',
      phone: '0501234567',
      city: 'חיפה',
      street: 'הרצל',
      buildingNumber: '5',
    });
  });

  it('leaves the fields empty for a profile without them', () => {
    expect(
      prefillFulfillment({
        phone: null,
        address: null,
        marketingConsent: false,
      }),
    ).toEqual(emptyFulfillment);
  });

  it('never ticks "save for next time" by itself', () => {
    expect(emptyFulfillment.saveAddress).toBe(false);
  });
});

describe('validateFulfillment', () => {
  it('asks pickup only for a phone', () => {
    expect(validateFulfillment({ ...emptyFulfillment, phone: '' })).toEqual({
      phone: 'required',
    });
    expect(
      validateFulfillment({ ...emptyFulfillment, phone: '03-1234567' }),
    ).toEqual({});
  });

  it('asks delivery for city, street and building number', () => {
    expect(
      validateFulfillment(
        delivery({ city: ' ', street: '', buildingNumber: '' }),
      ),
    ).toEqual({
      city: 'required',
      street: 'required',
      buildingNumber: 'required',
    });
  });

  it('refuses a phone that is not Israeli', () => {
    expect(validateFulfillment(delivery({ phone: '12345' }))).toEqual({
      phone: 'phone',
    });
  });

  it('refuses text longer than the order keeps', () => {
    expect(
      validateFulfillment(
        delivery({ apartment: '1'.repeat(11), notes: 'א'.repeat(201) }),
      ),
    ).toEqual({ apartment: 'tooLong', notes: 'tooLong' });
  });

  it('accepts a full delivery', () => {
    expect(validateFulfillment(delivery())).toEqual({});
  });
});

describe('toCreateOrderRequest', () => {
  const extras = { marketingConsent: false, shownTotal: 25980 };

  it('sends pickup without any address, even one typed before switching', () => {
    expect(
      toCreateOrderRequest(
        delivery({ method: 'pickup', saveAddress: true }),
        extras,
      ),
    ).toEqual({
      method: 'pickup',
      phone: '050-1234567',
      saveAddress: false,
      marketingConsent: false,
      shownTotal: 25980,
    });
  });

  it('sends delivery with the trimmed address and only the courier parts given', () => {
    expect(
      toCreateOrderRequest(
        delivery({ city: ' תל אביב ', apartment: '8', saveAddress: true }),
        { marketingConsent: true, shownTotal: 25980 },
      ),
    ).toEqual({
      method: 'delivery',
      address: {
        city: 'תל אביב',
        street: 'דיזנגוף',
        buildingNumber: '120',
        apartment: '8',
      },
      phone: '050-1234567',
      saveAddress: true,
      marketingConsent: true,
      shownTotal: 25980,
    });
  });
});
