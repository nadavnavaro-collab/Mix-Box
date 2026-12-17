import type { BoxItem } from './box';
import type { BoxQuoteLineRequest } from './box-quote';
import type { Image, Variant } from './catalog';

/** The most boxes one cart may hold; a box's lines are capped by `MAX_BOX_LINES`. */
export const MAX_CART_BOXES = 10;

/** A guest cart untouched this long is gone; customer carts never expire. */
export const GUEST_CART_DAYS = 30;

/** `POST /api/cart/items`: adds to the cart's loose line of that size, if any. */
export interface AddCartItemRequest {
  variantId: number;
  quantity: number;
}

/** `PATCH /api/cart/items/:id`: the line's new quantity, 1 up to what is in stock. */
export interface SetCartItemQuantityRequest {
  quantity: number;
}

/**
 * `POST /api/cart/boxes` and `PUT /api/cart/boxes/:id`: exactly what the
 * editor sends `POST /api/box-quote`, plus the participant count.
 */
export interface CartBoxRequest {
  /** The ready-made box it started from; none for a box built from scratch. */
  boxUrlName?: string;
  /** At least `MIN_PARTICIPANTS`; a box with fixed participants takes only its own. */
  participants: number;
  lines: BoxQuoteLineRequest[];
}

/** Why a cart line can't be bought as it is. Shown on the line; never removed silently. */
export const CartIssueCode = {
  /** Taken off sale (or, on a box, the ready-made box was taken off the site). */
  UNAVAILABLE: 'unavailable',
  OUT_OF_STOCK: 'out-of-stock',
  /** Fewer in stock than the line asks for; `available` says how many. */
  LOW_STOCK: 'low-stock',
  /** Alcohol or adult-themed, and this browser hasn't answered 18+. */
  NEEDS_AGE: 'needs-age',
} as const;
export type CartIssueCode = (typeof CartIssueCode)[keyof typeof CartIssueCode];

export type CartIssue =
  | { code: typeof CartIssueCode.LOW_STOCK; available: number }
  | { code: Exclude<CartIssueCode, typeof CartIssueCode.LOW_STOCK> };

/** A loose size in the cart. Amounts in agorot, computed now from the catalog. */
export interface CartItemView {
  /** The cart line's id, for `PATCH` and `DELETE /api/cart/items/:id`. */
  id: number;
  variantId: number;
  productId: number;
  productUrlName: string;
  productName: string;
  /** The size, with its label and current price. */
  variant: Variant;
  /** The size's own picture, else the product's; null when there is none. */
  image: Image | null;
  unitPrice: number;
  quantity: number;
  /** `unitPrice × quantity`; left out of `totals` while the line has an issue. */
  lineTotal: number;
  /** What this line may grow to: the stock less what the cart's boxes take. */
  maxQuantity: number;
  issue: CartIssue | null;
}

/**
 * A loose line the viewer may not see (no 18+ answer): only enough to say
 * so and to remove it, nothing about the product.
 */
export interface HiddenCartItemView {
  id: number;
  variantId: number;
  quantity: number;
  issue: { code: typeof CartIssueCode.NEEDS_AGE };
}

export type CartLineView = CartItemView | HiddenCartItemView;

export const isHiddenCartItem = (
  item: CartLineView,
): item is HiddenCartItemView => !('productName' in item);

/** A problem with one size of a box, or with the box itself (`variantId` null). */
export type CartBoxIssue = CartIssue & { variantId: number | null };

/** The ready-made box a cart box started from. */
export interface CartBoxSource {
  urlName: string;
  /** The event, in Hebrew, e.g. "ערב חברים". */
  title: string;
  imagePath: string;
}

export interface CartBoxView {
  /** The cart box's id, for `PUT` and `DELETE /api/cart/boxes/:id`. */
  id: number;
  /** Null for a box built from scratch: the web app shows its own title and picture. */
  readyMade: CartBoxSource | null;
  participants: number;
  /** The sizes the viewer may see, as the box editor shows them, in the order added. */
  items: BoxItem[];
  /** Σ of the items without an issue, in agorot. */
  regularTotal: number;
  /**
   * The box discount in percent, on what can be sold; 0 when the box isn't
   * full. An issue doesn't take it away: the issue holds checkout back.
   */
  discountRate: number;
  finalTotal: number;
  /** Full for its participants, counting every size it holds, flagged ones too. */
  isFull: boolean;
  issues: CartBoxIssue[];
}

export interface CartTotals {
  /** Before box discounts, over the lines without an issue, in agorot. */
  regularTotal: number;
  /** Σ of the boxes' discounts. */
  discount: number;
  finalTotal: number;
  /** Loose packages plus one per box, issues included: the header's count. */
  itemCount: number;
}

/** `GET /api/cart` and the answer to every cart write. */
export interface CartView {
  /** In the order they were added, like `items`. */
  boxes: CartBoxView[];
  items: CartLineView[];
  totals: CartTotals;
}

/** The codes of cart errors the web app reads; other refusals are plain 400s. */
export const CartErrorCode = {
  /** The whole cart would hold more of a size than is in stock. */
  STOCK_EXCEEDED: 'STOCK_EXCEEDED',
  /** `MAX_CART_BOXES` reached. */
  TOO_MANY_BOXES: 'TOO_MANY_BOXES',
} as const;
export type CartErrorCode = (typeof CartErrorCode)[keyof typeof CartErrorCode];

export interface CartErrorResponse {
  statusCode: number;
  code: CartErrorCode;
  message: string;
  /** With `STOCK_EXCEEDED`: the size over its stock. */
  variantId?: number;
  /** With `STOCK_EXCEEDED`: the most the request may ask of it, given the rest of the cart. */
  available?: number;
}
