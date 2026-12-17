import type {
  CheckoutValidateResponse,
  OrderSummary,
  OrderView,
} from '@mixbox/contracts';
import { cartWith } from './cart-fixtures';

/** Checkout and order data for the web tests. */

/** The answer for `cartWith()` (22980 agorot): delivery costs 30 ₪. */
export const reviewOf = (
  fields: Partial<CheckoutValidateResponse> = {},
): CheckoutValidateResponse => ({
  cart: cartWith(),
  changes: [],
  blockers: [],
  canCheckout: true,
  fulfillment: {
    pickup: { fee: 0, total: 22980 },
    delivery: { fee: 3000, total: 25980 },
    freeDeliveryAbove: 40000,
    pickupPoint: 'אלנבי 105, תל אביב',
  },
  contact: {
    phone: '0501234567',
    address: { city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '120' },
    marketingConsent: false,
  },
  ...fields,
});

export const orderView = (fields: Partial<OrderView> = {}): OrderView => ({
  orderNumber: 'MX-1042',
  status: 'CONFIRMED',
  createdAt: '2026-12-07T10:30:00.000Z',
  method: 'delivery',
  phone: '0501234567',
  address: {
    city: 'תל אביב',
    street: 'דיזנגוף',
    buildingNumber: '120',
    apartment: '8',
    floor: '3',
    notes: null,
  },
  pickupPoint: null,
  boxes: [
    {
      id: 1,
      readyMade: { title: 'פרה־גיים', imagePath: '/boxes/pre-game.svg' },
      participants: 4,
      items: [
        {
          id: 1,
          variantId: 9,
          productName: 'מיקס מוקטיילים',
          productUrlName: 'mocktail-mix',
          sizeLabel: '1 ל׳',
          unitPrice: 3900,
          quantity: 2,
          lineTotal: 7800,
        },
      ],
      regularTotal: 20000,
      discountRate: 10,
      discount: 2000,
      finalTotal: 18000,
    },
  ],
  items: [
    {
      id: 2,
      variantId: 3,
      productName: 'קולה',
      productUrlName: 'cola',
      sizeLabel: '6×330 מ״ל',
      unitPrice: 2490,
      quantity: 2,
      lineTotal: 4980,
    },
  ],
  totals: {
    regularTotal: 24980,
    discount: 2000,
    deliveryFee: 3000,
    total: 25980,
  },
  ...fields,
});

export const orderSummary = (
  fields: Partial<OrderSummary> = {},
): OrderSummary => ({
  orderNumber: 'MX-1042',
  status: 'CONFIRMED',
  createdAt: '2026-12-07T10:30:00.000Z',
  method: 'delivery',
  itemCount: 3,
  total: 25980,
  ...fields,
});
