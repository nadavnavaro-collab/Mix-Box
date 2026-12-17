import type { BoxItem } from './box';
import type { BoxGroup } from './catalog';
import type { BoxPricing } from './pricing';

/** The most lines an edited box may have. */
export const MAX_BOX_LINES = 60;

export interface BoxQuoteLineRequest {
  variantId: number;
  /** 1 up to the size's stock. */
  packages: number;
}

/** An edited box to price; nothing is stored. */
export interface BoxQuoteRequest {
  /** The ready-made box it started from, for the sold-out essentials rule. */
  boxUrlName?: string;
  /** Each size at most once. */
  lines: BoxQuoteLineRequest[];
}

export interface BoxQuote {
  /** In request order, the same shape as a packed box's lines. */
  lines: BoxItem[];
  /** The core groups with at least one line. */
  groups: BoxGroup[];
  /** An item of every core group (sold-out recipe essentials excused): discounted. */
  full: boolean;
  /** In agorot, before the box discount. */
  regularTotal: number;
  price: BoxPricing;
}
