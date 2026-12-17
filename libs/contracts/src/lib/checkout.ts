import type { AddressInput } from './auth';
import type { CartView } from './cart';

/** How the customer gets the order: self-pickup is the default and always free. */
export const FulfillmentMethod = {
  PICKUP: 'pickup',
  DELIVERY: 'delivery',
} as const;
export type FulfillmentMethod =
  (typeof FulfillmentMethod)[keyof typeof FulfillmentMethod];

export const FULFILLMENT_METHODS = Object.values(FulfillmentMethod);

/** The single (fictional) pickup point. */
export const PICKUP_POINT = 'אלנבי 105, תל אביב';

/**
 * A cart line at checkout: a loose line by its cart item id, a box by its
 * cart box id (the two id spaces overlap, hence the prefix).
 */
export type CheckoutLineId = `item:${number}` | `box:${number}`;

export const checkoutLineId = {
  item: (cartItemId: number): CheckoutLineId => `item:${cartItemId}`,
  box: (cartBoxId: number): CheckoutLineId => `box:${cartBoxId}`,
};

export const CHECKOUT_LINE_ID_PATTERN = /^(item|box):[1-9]\d{0,9}$/;

/** The price the shopper last saw for a line: a loose line's `lineTotal`, a box's `finalTotal`. */
export interface ShownLine {
  id: CheckoutLineId;
  price: number;
}

/** At most one entry per cart line: loose lines plus boxes. */
export const MAX_SHOWN_LINES = 200;

/** `POST /api/checkout/validate`: what the page showed, to say what differs now. */
export interface CheckoutValidateRequest {
  /** The cart's final total as shown, without delivery, in agorot. */
  shownTotal: number;
  shownLines: ShownLine[];
}

/** A shown price that is different now; `now` is null when the line is gone or can't be priced for this viewer. */
export interface PriceChange {
  id: CheckoutLineId | 'total';
  was: number;
  now: number | null;
}

export const CheckoutBlockerCode = {
  EMPTY_CART: 'EMPTY_CART',
  /** The line (loose or box) has an issue; the issue is on the line in `cart`. */
  LINE_ISSUE: 'LINE_ISSUE',
} as const;
export type CheckoutBlockerCode =
  (typeof CheckoutBlockerCode)[keyof typeof CheckoutBlockerCode];

export type CheckoutBlocker =
  | { code: typeof CheckoutBlockerCode.EMPTY_CART }
  | { code: typeof CheckoutBlockerCode.LINE_ISSUE; id: CheckoutLineId };

/** One way to get the order: its fee and the order's total with it, in agorot. */
export interface FulfillmentOption {
  fee: number;
  total: number;
}

export interface FulfillmentPreview {
  pickup: FulfillmentOption;
  delivery: FulfillmentOption;
  /** Delivery is free when the cart's final total is strictly above this. */
  freeDeliveryAbove: number;
  pickupPoint: string;
}

/** The profile's details, to prefill the fulfillment step. */
export interface CheckoutContact {
  phone: string | null;
  address: AddressInput | null;
  marketingConsent: boolean;
}

/** The answer of `POST /api/checkout/validate`. Nothing is written. */
export interface CheckoutValidateResponse {
  /** The cart as `GET /api/cart` answers it, priced now. */
  cart: CartView;
  changes: PriceChange[];
  blockers: CheckoutBlocker[];
  /** True only with no blockers. */
  canCheckout: boolean;
  fulfillment: FulfillmentPreview;
  contact: CheckoutContact;
}
