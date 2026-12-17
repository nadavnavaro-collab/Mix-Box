import {
  MAX_PAGE_LIMIT,
  isProductSort,
  normalizeSearch,
  SEARCH_MAX_LENGTH,
  type ProductDetail,
  type ProductListQuery,
  type ProductSort,
  type Variant,
} from '@mixbox/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SEARCH_PARAMS } from '../../lib/routes';
import {
  useSearchParam,
  useSearchParamsPatch,
} from '../../lib/use-search-param';
import { pickVariant } from '../../lib/variants';
import { catalogApi } from './api';
import { NARROWING_PARAMS, type ProductListAnswer } from './list-query';
import { catalogKeys } from './query-keys';

export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: ({ signal }) => catalogApi.categories({ signal }),
  });
}

/** The shop shows one page of the largest size; paging controls are out of scope for now. */
const SHOP_PAGE_LIMIT = MAX_PAGE_LIMIT;

/** Typing waits this long before the URL (and the request) follows. */
export const SEARCH_DELAY_MS = 500;

export type ShopFilterActions = {
  setCategory: (category?: string) => void;
  setSearch: (search?: string) => void;
  setInStock: (inStock: boolean) => void;
  setSort: (sort?: ProductSort) => void;
  clearFilters: () => void;
};

/** An unknown ?sort= in a shared link falls back to the default instead of failing the request. */
const toSort = (value: string | null) =>
  isProductSort(value) ? value : undefined;

/** A shared ?q= is normalised and cut to what the API accepts, like an unknown sort is dropped. */
const toSearch = (value: string | null) =>
  normalizeSearch(value?.slice(0, SEARCH_MAX_LENGTH));

/**
 * The browser URL is the source of truth for the shop: this hook turns it
 * into the typed list query and back (`?category=&q=&inStock=1&sort=`). The
 * page and its controls read the same `ProductListQuery` the API gets, so a
 * new filter is read and written here and nowhere else.
 */
export function useProductListQuery() {
  const [params] = useSearchParams();
  const patch = useSearchParamsPatch();

  const query: ProductListQuery = {
    filters: {
      category: params.get(SEARCH_PARAMS.category) ?? undefined,
      inStock: params.get(SEARCH_PARAMS.inStock) === '1' || undefined,
    },
    search: toSearch(params.get(SEARCH_PARAMS.search)),
    sort: toSort(params.get(SEARCH_PARAMS.sort)),
    pagination: { limit: SHOP_PAGE_LIMIT },
  };

  const actions = useMemo<ShopFilterActions>(
    () => ({
      setCategory: (category) => patch({ [SEARCH_PARAMS.category]: category }),
      // Typing replaces the history entry, so Back leaves the shop, not a letter
      setSearch: (search) =>
        patch(
          { [SEARCH_PARAMS.search]: search || undefined },
          { replace: true },
        ),
      setInStock: (inStock) =>
        patch({ [SEARCH_PARAMS.inStock]: inStock ? '1' : undefined }),
      setSort: (sort) => patch({ [SEARCH_PARAMS.sort]: sort }),
      clearFilters: () =>
        patch(
          Object.fromEntries(
            NARROWING_PARAMS.map((param) => [param, undefined]),
          ),
        ),
    }),
    [patch],
  );

  return { query, actions };
}

/**
 * The search box's text, which leads the URL by a short pause: the URL (and
 * the request) follow once typing stops, and the box follows the URL when it
 * changes elsewhere (clear, Back). What the shopper typed is kept while it
 * already matches the URL, so a pause after "קוקה " keeps the space.
 */
export function useSearchText(
  search: string | undefined,
  setSearch: (search?: string) => void,
) {
  const [text, setText] = useState(search ?? '');
  // The last URL value this hook saw; React's pattern for adjusting state to a
  // new prop during render, without an effect
  const [lastUrlSearch, setLastUrlSearch] = useState(search);
  if (search !== lastUrlSearch) {
    setLastUrlSearch(search);
    if (normalizeSearch(text) !== search) setText(search ?? '');
  }

  // Any URL change gives a new `setSearch` (react-router), which restarts the
  // pause; a category click while typing just waits a little longer
  useEffect(() => {
    const settled = normalizeSearch(text);
    if (settled === search) return;
    const timer = setTimeout(() => setSearch(settled), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, search, setSearch]);

  return [text, setText] as const;
}

/**
 * A new search or filter keeps the current results on screen until the next
 * page arrives. Each answer carries the query it answers, so the result line
 * and the empty states describe the results shown, not the query in flight.
 */
export function useProducts(query: ProductListQuery) {
  return useQuery({
    queryKey: catalogKeys.products(query),
    queryFn: async ({ signal }): Promise<ProductListAnswer> => ({
      query,
      page: await catalogApi.products(query, { signal }),
    }),
    placeholderData: keepPreviousData,
  });
}

export function useProduct(urlName: string) {
  return useQuery({
    queryKey: catalogKeys.product(urlName),
    queryFn: ({ signal }) => catalogApi.product(urlName, { signal }),
  });
}

export function useSimilarProducts(urlName: string) {
  return useQuery({
    queryKey: catalogKeys.similar(urlName),
    queryFn: ({ signal }) => catalogApi.similar(urlName, { signal }),
  });
}

/**
 * Which size of the product is selected, kept in the URL (`?size=<variant id>`).
 * A sold-out or unknown size falls back to the default, and the URL follows.
 */
export function useSelectedVariant(product?: ProductDetail) {
  const [size, setSize] = useSearchParam(SEARCH_PARAMS.size);
  const requested = Number(size) || undefined;
  const selected = product
    ? pickVariant(product.variants, product.defaultVariantId, requested)
    : undefined;

  useEffect(() => {
    if (selected && requested !== undefined && requested !== selected.id) {
      setSize(String(selected.id), { replace: true });
    }
  }, [selected, requested, setSize]);

  const select = useCallback(
    (variant: Variant) => setSize(String(variant.id), { replace: true }),
    [setSize],
  );
  return [selected, select] as const;
}
