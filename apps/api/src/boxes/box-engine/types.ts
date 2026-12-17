import type { BoxGroup, BoxQuantityType, ContentUnit } from '@mixbox/contracts';

/**
 * The engine's own shapes: plain data, no entities, so it is tested without a
 * database. The boxes service builds them from the catalog.
 */

/** A size for sale. */
export interface EngineVariant {
  id: number;
  itemsPerPack: number;
  contentPerItem: number;
  /** In agorot. */
  price: number;
  inStock: number;
}

export interface EngineProduct {
  id: number;
  name: string;
  subcategoryId: number;
  categoryId: number;
  group: BoxGroup;
  isAlcoholic: boolean;
  /** A drinking game: swapped for its alternative without 18+, never a substitute. */
  isAdultThemed: boolean;
  contentUnit: ContentUnit;
  /** Only the sizes for sale. */
  variants: EngineVariant[];
}

export interface EngineRule {
  productId: number;
  quantityType: BoxQuantityType;
  /** In the product's contentUnit. */
  amount: number;
  groupSize: number | null;
  maxPerPerson: number | null;
  alternativeProductId: number | null;
  /** May be filled by another product of its subcategory without a notice. */
  isFlexible: boolean;
}

export interface PackInput {
  rules: EngineRule[];
  participants: number;
  /** The viewer declared 18+. */
  adult: boolean;
  /**
   * The recipe's products and alternatives (alcohol included: the engine
   * applies the age rule to them), plus the substitute candidates the viewer
   * may see, ordered by preference.
   */
  catalog: EngineProduct[];
}

export const PackNoticeKind = {
  /** No 18+ declaration: the alcohol-free alternative stands in. */
  ALTERNATIVE: 'ALTERNATIVE',
  /** No 18+ declaration and no alternative: left out. */
  LEFT_OUT: 'LEFT_OUT',
  /** The regular size ran short: another product makes up the rest. */
  SUBSTITUTED: 'SUBSTITUTED',
  /** The regular size ran short: other sizes of it make up the rest. */
  SIZE_CHANGED: 'SIZE_CHANGED',
  /** Alcohol rounded up to whole bottles above its per-person maximum. */
  ROUNDED_UP: 'ROUNDED_UP',
  /** Nothing could make up the rest: the box has what there is. */
  SHORT: 'SHORT',
  /** An essential with none left: noted, not replaced. */
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  /** None left and nothing to replace it. */
  MISSING: 'MISSING',
} as const;
export type PackNoticeKind =
  (typeof PackNoticeKind)[keyof typeof PackNoticeKind];

export interface PackNotice {
  kind: PackNoticeKind;
  /** The product the line asked for. */
  productName: string;
  replacementName?: string;
}

/** Packages of one size of one product. */
export interface PackedItem {
  product: EngineProduct;
  variant: EngineVariant;
  packages: number;
  /** In agorot. */
  total: number;
}

/** Another way to make up a short line's rest; the shopper may switch. */
export interface PackOption {
  product: EngineProduct;
  items: PackedItem[];
  /** For the rest only, in agorot — not comparable with the line's total. */
  total: number;
}

/** One recipe line, packed: usually one item; more when its stock ran short. */
export interface PackedLine {
  /** The recipe line's core group, kept whatever stands in. */
  group: BoxGroup;
  items: PackedItem[];
  /**
   * The first `kept` items are the recipe product's own stock (its regular
   * size, or all of it when nothing was made up); an option replaces the
   * items after them.
   */
  kept: number;
  /** In agorot. */
  lineTotal: number;
  /** Why it differs from the recipe: the age swap, then the stock. */
  notices: PackNotice[];
  /** Other ways to make up the rest, cheapest first (at most `MAX_OPTIONS`). */
  options: PackOption[];
}

/** How many other ways a short line offers. */
export const MAX_OPTIONS = 3;

export interface PackedBox {
  /** In recipe order. */
  lines: PackedLine[];
  /** Recipe lines that ended up with no item. */
  notices: PackNotice[];
  /** In agorot, before any box discount. */
  regularTotal: number;
  /**
   * The recipe calls for essentials and none of them has a size in stock:
   * the box discount excuses the missing essentials (`isFullBox`).
   */
  essentialsUnavailable: boolean;
}
