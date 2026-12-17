import type { AddressInput } from './auth';
import type { CheckoutBlocker, FulfillmentMethod } from './checkout';

/** An order is created confirmed; later statuses (shipped, collected) come with the admin. */
export const OrderStatus = {
  CONFIRMED: 'CONFIRMED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/** Order numbers are `MX-` and a database sequence that starts here. */
export const ORDER_NUMBER_PREFIX = 'MX-';
export const ORDER_NUMBER_START = 1001;

/** What the courier needs beyond the profile address; kept on the order only. */
export const APARTMENT_MAX_LENGTH = 10;
export const FLOOR_MAX_LENGTH = 10;
export const DELIVERY_NOTES_MAX_LENGTH = 200;

export const formatOrderNumber = (sequence: number): string =>
  `${ORDER_NUMBER_PREFIX}${sequence}`;

/** The sequence behind `MX-1042`; null for anything that isn't an order number. */
export function parseOrderNumber(orderNumber: string): number | null {
  const match = /^MX-([1-9]\d{3,8})$/.exec(orderNumber);
  return match ? Number(match[1]) : null;
}

/** The header that makes `POST /api/orders` safe to repeat: a v4 UUID, one per payment attempt, unique per customer. */
export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';

/** The profile's three fields plus what the courier needs for this order only. */
export interface DeliveryAddressInput extends AddressInput {
  apartment?: string;
  floor?: string;
  /** Notes for the courier. */
  notes?: string;
}

/**
 * `POST /api/orders`. There is no card field: the payment is simulated in
 * the browser and nothing about the card is ever sent.
 */
export interface CreateOrderRequest {
  method: FulfillmentMethod;
  /** Required for delivery, refused for pickup. */
  address?: DeliveryAddressInput;
  /** Israeli mobile or landline; stored as digits. */
  phone: string;
  /** Overwrite the profile's phone, and with delivery its address, with this order's. */
  saveAddress?: boolean;
  /** True records the consent; false or absent leaves the profile as it is. */
  marketingConsent?: boolean;
  /** The total the summary showed, delivery included, in agorot. */
  shownTotal: number;
}

/** One size as it was ordered; amounts in agorot, frozen at the order. */
export interface OrderItemView {
  id: number;
  variantId: number;
  productName: string;
  productUrlName: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/** The ready-made box an order box started from, as it was then. */
export interface OrderBoxSource {
  title: string;
  imagePath: string;
}

export interface OrderBoxView {
  id: number;
  /** Null for a box built from scratch: the web app shows its own title and picture. */
  readyMade: OrderBoxSource | null;
  participants: number;
  items: OrderItemView[];
  regularTotal: number;
  /** Percent; 0 when the box wasn't full. */
  discountRate: number;
  discount: number;
  finalTotal: number;
}

export interface OrderAddress {
  city: string;
  street: string;
  buildingNumber: string;
  apartment: string | null;
  floor: string | null;
  notes: string | null;
}

export interface OrderTotals {
  /** Before box discounts. */
  regularTotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
}

/** An order as it was placed: `POST /api/orders` and `GET /api/orders/:orderNumber`. */
export interface OrderView {
  /** e.g. "MX-1042". */
  orderNumber: string;
  status: OrderStatus;
  /** ISO 8601. */
  createdAt: string;
  method: FulfillmentMethod;
  phone: string;
  /** Null for pickup. */
  address: OrderAddress | null;
  /** Null for delivery. */
  pickupPoint: string | null;
  /** In the order they were added to the cart, like `items`. */
  boxes: OrderBoxView[];
  /** The loose items. */
  items: OrderItemView[];
  totals: OrderTotals;
}

/** One row of `GET /api/orders`, newest first. */
export interface OrderSummary {
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  method: FulfillmentMethod;
  /** Loose packages plus one per box, as the cart counts them. */
  itemCount: number;
  total: number;
}

/** Why an order wasn't placed (a 409, or the 422 below); every one leaves stock, cart and profile as they were. */
export const OrderErrorCode = {
  /** No cart, or nothing in it. */
  CART_EMPTY: 'CART_EMPTY',
  /** A line has an issue (`blockers`): back to the review. */
  CART_CHANGED: 'CART_CHANGED',
  /** The total now (`total.now`) isn't the one the summary showed. */
  TOTAL_CHANGED: 'TOTAL_CHANGED',
  /** A size (`variantId`) ran out while the order was being placed. */
  STOCK_CHANGED: 'STOCK_CHANGED',
  /**
   * A 422: the Idempotency-Key already placed an order with another body.
   * Nothing changed; a new attempt needs a new key.
   */
  IDEMPOTENCY_KEY_MISMATCH: 'IDEMPOTENCY_KEY_MISMATCH',
} as const;
export type OrderErrorCode =
  (typeof OrderErrorCode)[keyof typeof OrderErrorCode];

export interface OrderErrorResponse {
  statusCode: number;
  code: OrderErrorCode;
  message: string;
  /** With `CART_CHANGED`. */
  blockers?: CheckoutBlocker[];
  /** With `TOTAL_CHANGED`, in agorot. */
  total?: { was: number; now: number };
  /** With `STOCK_CHANGED`. */
  variantId?: number;
}
