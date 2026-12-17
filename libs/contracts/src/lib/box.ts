import type { BoxGroup, ContentUnit, Image, Variant } from './catalog';
import type { BoxPricing } from './pricing';

/**
 * How much of a product a box line needs, in the product's content unit:
 * per participant, one `amount` for every `groupSize` participants, or a
 * fixed amount for any group.
 */
export const BoxQuantityType = {
  PER_PERSON: 'PER_PERSON',
  PER_GROUP: 'PER_GROUP',
  FIXED: 'FIXED',
} as const;
export type BoxQuantityType =
  (typeof BoxQuantityType)[keyof typeof BoxQuantityType];

/** Every box is for at least 2; there is no upper limit (stock is the practical one). */
export const MIN_PARTICIPANTS = 2;

/** The participant count a box opens with, unless it has fixedParticipants. */
export const DEFAULT_PARTICIPANTS = 6;

/** GET /api/boxes/:urlName query: `participants` defaults to DEFAULT_PARTICIPANTS. */
export interface BoxQuery {
  participants?: number;
}

/** Why a box line differs from its recipe, or why a line has no item. */
export const BoxNoticeKind = {
  /** No 18+ declaration: the alternative stands in. */
  ALTERNATIVE: 'ALTERNATIVE',
  /** No 18+ declaration and no alternative: left out. */
  LEFT_OUT: 'LEFT_OUT',
  /** Another product makes up what the regular size couldn't. */
  SUBSTITUTED: 'SUBSTITUTED',
  /** Other sizes of the same product make it up. */
  SIZE_CHANGED: 'SIZE_CHANGED',
  /** Alcohol rounded up to whole bottles above its per-person maximum. */
  ROUNDED_UP: 'ROUNDED_UP',
  /** Not enough in stock in any form: the box has what there is. */
  SHORT: 'SHORT',
  /** An essential with none left: noted, not replaced. */
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  /** None left and nothing to replace it. */
  MISSING: 'MISSING',
} as const;
export type BoxNoticeKind = (typeof BoxNoticeKind)[keyof typeof BoxNoticeKind];

export interface BoxNotice {
  kind: BoxNoticeKind;
  /** The product the line asked for. */
  productName: string;
  replacementName?: string;
}

/** One size of one product in a box: the packed box's lines and the edited box's quote. */
export interface BoxItem {
  productId: number;
  productUrlName: string;
  productName: string;
  /** The product's core group (an option may come from another group than its line). */
  group: BoxGroup;
  variant: Variant;
  /**
   * Every size of the product that is for sale, smallest first, so the editor
   * offers another size without asking for the product again.
   */
  sizes: Variant[];
  /** The picture for this size: its own, else the product's; null when there is none. */
  image: Image | null;
  packages: number;
  /** In agorot. */
  total: number;
  /**
   * What the line holds in all, in the product's unit (ml, g or pieces): the
   * explanation sums it ("10.5 ל׳ שתייה") without guessing from the label.
   */
  content: { amount: number; unit: ContentUnit };
}

/** Another way to make up a short line's rest; the shopper may switch. */
export interface BoxOption {
  productName: string;
  items: BoxItem[];
  /** For the rest only, in agorot. */
  total: number;
}

/** One recipe line, packed. */
export interface BoxLine {
  group: BoxGroup;
  items: BoxItem[];
  /**
   * The first `kept` items are the recipe product's own stock; an option
   * replaces the items after them. Equals `items.length` when nothing was
   * made up, 0 when none of the product was left.
   */
  kept: number;
  /** In agorot. */
  lineTotal: number;
  notices: BoxNotice[];
  options: BoxOption[];
}

/** A ready-made box in the quick pick. */
export interface BoxSummary {
  id: number;
  urlName: string;
  name: string;
  /** The event, in Hebrew, e.g. "ערב חברים". */
  title: string;
  description: string;
  /** Public path of the illustration, e.g. /boxes/friends-night.svg */
  imagePath: string;
  /** Always this many participants (Date Night, Couples Games), else null. */
  fixedParticipants: number | null;
  /**
   * Price after the box discount for the default participant count, in
   * agorot; null until computed.
   */
  fromPrice: number | null;
}

/** A box packed for a participant count. */
/** The packed box; its own price is `regularTotal`, so no list "from" price. */
export interface BoxDetail extends Omit<BoxSummary, 'fromPrice'> {
  participants: number;
  lines: BoxLine[];
  /** Recipe lines that ended up with no item. */
  notices: BoxNotice[];
  /** Σ lineTotal, before any box discount, in agorot. */
  regularTotal: number;
  /** The box discount on `regularTotal`: none unless the box is full. */
  price: BoxPricing;
}
