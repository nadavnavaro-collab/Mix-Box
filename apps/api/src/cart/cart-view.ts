import {
  type BoxItem,
  type CartBoxIssue,
  type CartBoxView,
  type CartIssue,
  CartIssueCode,
  type CartLineView,
  type CartView,
  isSoldOut,
} from '@mixbox/contracts';
import { boxPrice, isFullBox } from '@mixbox/pricing';
import { toBoxItem } from '../boxes/box-item.mapper';
import { type LineIssue, priceBox } from '../box-quote/price-lines';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';
import type { CartBox } from './entities/cart-box.entity';
import type { CartItem } from './entities/cart-item.entity';

/** What a cart view is built from: the cart's rows and the catalog as it is now. */
export interface CartRows {
  /** In the order added, each with its ready-made `box` loaded. */
  boxes: CartBox[];
  /** In the order added, loose and boxed. */
  items: CartItem[];
  /** The cart's sizes the viewer may see, on sale or not (`visibleVariantsQuery`). */
  variants: ProductVariant[];
  /** By ready-made box id. */
  essentialsUnavailable: Map<number, boolean>;
}

export const emptyCartView = (): CartView => ({
  boxes: [],
  items: [],
  totals: { regularTotal: 0, discount: 0, finalTotal: 0, itemCount: 0 },
});

/**
 * Sizes are never deleted, so a cart size that didn't load is one the age
 * rule hides from this viewer.
 */
function boxIssue(issue: LineIssue): CartBoxIssue {
  const { variantId } = issue;
  switch (issue.kind) {
    case 'MISSING':
      return { variantId, code: CartIssueCode.NEEDS_AGE };
    case 'OFF_SALE':
      return { variantId, code: CartIssueCode.UNAVAILABLE };
    case 'OVER_STOCK':
      return issue.available > 0
        ? {
            variantId,
            code: CartIssueCode.LOW_STOCK,
            available: issue.available,
          }
        : { variantId, code: CartIssueCode.OUT_OF_STOCK };
    case 'DUPLICATE':
      // UQ_cart_item_box_variant keeps each size once per box
      throw new Error(`cart box holds size ${variantId} twice`);
  }
}

/** What the whole cart has taken of each size so far, in the order added. */
type UsedStock = Map<number, number>;

const stockLeft = (variant: ProductVariant, used: UsedStock) =>
  Math.max(0, variant.inStock - (used.get(variant.id) ?? 0));

const take = (used: UsedStock, variantId: number, quantity: number) =>
  used.set(variantId, (used.get(variantId) ?? 0) + quantity);

function toCartBoxView(
  box: CartBox,
  items: CartItem[],
  byId: Map<number, ProductVariant>,
  essentialsUnavailable: boolean,
  used: UsedStock,
): CartBoxView {
  const lines = items.map((item) => ({
    variantId: item.variantId,
    packages: item.quantity,
  }));
  // The stock is the whole cart's: this box gets what the earlier ones left.
  const left = items.flatMap((item) => {
    const variant = byId.get(item.variantId);
    return variant ? [{ ...variant, inStock: stockLeft(variant, used) }] : [];
  });
  const { quote, issues } = priceBox(lines, left, { essentialsUnavailable });
  for (const item of items) take(used, item.variantId, item.quantity);
  const boxIssues: CartBoxIssue[] = issues.map(boxIssue);
  if (box.box && !box.box.isActive) {
    boxIssues.unshift({ variantId: null, code: CartIssueCode.UNAVAILABLE });
  }
  const shown: BoxItem[] = items.flatMap((item) => {
    const variant = byId.get(item.variantId);
    return variant ? [toBoxItem(variant.product, variant, item.quantity)] : [];
  });
  // Decision 2026-12-07: an issue doesn't cost the box its discount. Fullness
  // counts every size the box holds, flagged ones too (a hidden 18+ size has
  // no known group); the discount is on what can be sold, and the flag is what
  // holds checkout back until the shopper fixes it.
  const isFull = isFullBox(new Set(shown.map((item) => item.group)), {
    essentialsUnavailable,
  });
  const price = boxPrice(quote.regularTotal, { full: isFull });
  return {
    id: box.id,
    readyMade: box.box
      ? {
          urlName: box.box.urlName,
          title: box.box.title,
          imagePath: box.box.imagePath,
        }
      : null,
    participants: box.participants,
    items: shown,
    regularTotal: quote.regularTotal,
    discountRate: price.percent,
    finalTotal: price.finalPrice,
    isFull,
    issues: boxIssues,
  };
}

function looseIssue(
  variant: ProductVariant,
  quantity: number,
  available: number,
): CartIssue | null {
  if (!variant.isForSale) return { code: CartIssueCode.UNAVAILABLE };
  if (isSoldOut(variant)) return { code: CartIssueCode.OUT_OF_STOCK };
  if (quantity > available) {
    return available > 0
      ? { code: CartIssueCode.LOW_STOCK, available }
      : { code: CartIssueCode.OUT_OF_STOCK };
  }
  return null;
}

function toCartLineView(
  item: CartItem,
  variant: ProductVariant | undefined,
  used: UsedStock,
): CartLineView {
  const { id, variantId, quantity } = item;
  if (!variant) {
    return {
      id,
      variantId,
      quantity,
      issue: { code: CartIssueCode.NEEDS_AGE },
    };
  }
  const available = variant.isForSale ? stockLeft(variant, used) : 0;
  take(used, variantId, quantity);
  const shown = toBoxItem(variant.product, variant, quantity);
  return {
    id,
    variantId,
    productId: shown.productId,
    productUrlName: shown.productUrlName,
    productName: shown.productName,
    variant: shown.variant,
    image: shown.image,
    unitPrice: variant.price,
    quantity,
    lineTotal: shown.total,
    maxQuantity: available,
    issue: looseIssue(variant, quantity, available),
  };
}

/**
 * The cart as the shopper sees it, priced now through the box pricing core.
 * A line with an issue is shown, never dropped, and left out of the totals.
 */
export function toCartView({
  boxes,
  items,
  variants,
  essentialsUnavailable,
}: CartRows): CartView {
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const itemsOfBox = new Map<number, CartItem[]>();
  for (const item of items) {
    if (item.cartBoxId === null) continue;
    itemsOfBox.set(item.cartBoxId, [
      ...(itemsOfBox.get(item.cartBoxId) ?? []),
      item,
    ]);
  }

  // Boxes first, in the order added, then loose lines get what remains.
  const used: UsedStock = new Map();
  const boxViews = boxes.map((box) =>
    toCartBoxView(
      box,
      itemsOfBox.get(box.id) ?? [],
      byId,
      box.boxId === null
        ? false
        : (essentialsUnavailable.get(box.boxId) ?? false),
      used,
    ),
  );
  const loose = items.filter((item) => item.cartBoxId === null);
  const lineViews = loose.map((item) =>
    toCartLineView(item, byId.get(item.variantId), used),
  );

  const looseTotal = lineViews.reduce(
    (sum, line) =>
      'lineTotal' in line && line.issue === null ? sum + line.lineTotal : sum,
    0,
  );
  const regularTotal =
    looseTotal + boxViews.reduce((sum, box) => sum + box.regularTotal, 0);
  const discount = boxViews.reduce(
    (sum, box) => sum + box.regularTotal - box.finalTotal,
    0,
  );
  return {
    boxes: boxViews,
    items: lineViews,
    totals: {
      regularTotal,
      discount,
      finalTotal: regularTotal - discount,
      itemCount:
        loose.reduce((sum, item) => sum + item.quantity, 0) + boxes.length,
    },
  };
}
