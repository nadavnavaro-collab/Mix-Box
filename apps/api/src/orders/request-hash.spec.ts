import { type CreateOrderRequest, FulfillmentMethod } from '@mixbox/contracts';
import { requestHash } from './request-hash';

// covers checkout-order-history AC7 (review): a key reused with another body is caught by its hash

const pickup: CreateOrderRequest = {
  method: FulfillmentMethod.PICKUP,
  phone: '0521234567',
  shownTotal: 2400,
};
const delivery: CreateOrderRequest = {
  method: FulfillmentMethod.DELIVERY,
  address: { city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '50' },
  phone: '0521234567',
  saveAddress: true,
  shownTotal: 5400,
};

describe('requestHash', () => {
  it('is a SHA-256 in hex', () => {
    expect(requestHash(pickup)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is the same for the same order, in any key order, unticked boxes sent or not', () => {
    expect(
      requestHash({
        shownTotal: 2400,
        saveAddress: false,
        marketingConsent: false,
        phone: '0521234567',
        method: FulfillmentMethod.PICKUP,
      }),
    ).toBe(requestHash(pickup));
    expect(
      requestHash({
        ...delivery,
        address: { ...delivery.address!, apartment: undefined },
      }),
    ).toBe(requestHash(delivery));
  });

  it.each<[string, Partial<CreateOrderRequest>]>([
    ['the method', { method: FulfillmentMethod.DELIVERY }],
    ['the phone', { phone: '0541234567' }],
    ['the total', { shownTotal: 2401 }],
    ['the consent', { marketingConsent: true }],
  ])('changes with %s', (_, change) => {
    expect(requestHash({ ...pickup, ...change })).not.toBe(requestHash(pickup));
  });

  it.each(['city', 'street', 'buildingNumber', 'apartment', 'floor', 'notes'])(
    'changes with the address’s %s',
    (field) => {
      expect(
        requestHash({
          ...delivery,
          address: { ...delivery.address!, [field]: 'אחר' },
        }),
      ).not.toBe(requestHash(delivery));
    },
  );

  it('changes with saving the address', () => {
    expect(requestHash({ ...delivery, saveAddress: false })).not.toBe(
      requestHash(delivery),
    );
  });
});
