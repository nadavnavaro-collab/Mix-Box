import type {
  Paginated,
  ProductListQuery,
  ProductSummary,
} from '@mixbox/contracts';
import { SEARCH_PARAMS } from '../../lib/routes';

/**
 * What narrows the list, each with its URL parameter and how to see it in the
 * query. `isNarrowed` and "ניקוי הסינון" both read this one table, so a new
 * filter is added here once. The sort is how to show the list, not what is in
 * it, so it is not here.
 */
const NARROWING = [
  {
    param: SEARCH_PARAMS.category,
    isSet: (q: ProductListQuery) => Boolean(q.filters?.category),
  },
  {
    param: SEARCH_PARAMS.inStock,
    isSet: (q: ProductListQuery) => Boolean(q.filters?.inStock),
  },
  {
    param: SEARCH_PARAMS.search,
    isSet: (q: ProductListQuery) => Boolean(q.search),
  },
] as const;

/** The URL parameters "ניקוי הסינון" removes. */
export const NARROWING_PARAMS = NARROWING.map((rule) => rule.param);

/** An empty answer to a narrowed query is "no matches" (clearing helps), not an empty shop. */
export const isNarrowed = (query: ProductListQuery) =>
  NARROWING.some((rule) => rule.isSet(query));

/** A page of products together with the query it answers. */
export type ProductListAnswer = {
  query: ProductListQuery;
  page: Paginated<ProductSummary>;
};
