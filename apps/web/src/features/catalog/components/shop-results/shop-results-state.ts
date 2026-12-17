import type { ProductSummary } from '@mixbox/contracts';
import { CATALOG_COPY } from '../../copy';
import { isNarrowed, type ProductListAnswer } from '../../list-query';

export type ShopResultsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'empty' }
  | { status: 'no-matches' }
  | {
      status: 'ready';
      products: ProductSummary[];
      total: number;
      search?: string;
    };

/**
 * The one state the results area is in; an error in either query wins. It
 * reads the answer on screen (with the query it answers), so while the next
 * query loads it still describes what is shown. An empty answer is "no
 * matches" when that query narrowed the list (clearing helps), and plain
 * "empty" when the shop itself has nothing.
 */
export function shopResultsState({
  isError,
  isPending,
  answer,
}: {
  isError: boolean;
  isPending: boolean;
  answer?: ProductListAnswer;
}): ShopResultsState {
  if (isError) return { status: 'error' };
  if (isPending || !answer) return { status: 'loading' };
  const { query, page } = answer;
  if (page.data.length === 0) {
    return { status: isNarrowed(query) ? 'no-matches' : 'empty' };
  }
  // The shop shows one page until it gets paging controls; say so before a
  // count like "120 מוצרים" sits above a grid of 100
  if (import.meta.env.DEV && page.meta.total > page.data.length) {
    console.warn('Shop shows one page; total exceeds the page limit');
  }
  return {
    status: 'ready',
    products: page.data,
    total: page.meta.total,
    search: query.search,
  };
}

/**
 * What the always-present live region says, so a screen reader hears both a
 * new count and "nothing matches" as the shopper types. Loading and errors
 * announce themselves (status / alert).
 */
export function resultsAnnouncement(state: ShopResultsState): string {
  switch (state.status) {
    case 'ready':
      return CATALOG_COPY.resultsText(state.total, state.search);
    case 'no-matches':
      return CATALOG_COPY.shop.noMatchesTitle;
    case 'empty':
      return CATALOG_COPY.shop.emptyTitle;
    default:
      return '';
  }
}
