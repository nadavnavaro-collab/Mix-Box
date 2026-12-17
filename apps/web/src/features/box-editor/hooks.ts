import type { BoxQuoteRequest, ProductFilters } from '@mixbox/contracts';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { boxEditorApi } from './api';
import { boxEditorKeys } from './query-keys';
import type { EditedLines } from './reducer';

/** How long the editor waits after the last change before asking for a price. */
export const QUOTE_DELAY_MS = 300;

function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/**
 * The edited box's price from the API, asked once the shopper pauses. The
 * last price stays on screen (marked as updating) while a newer one loads.
 */
export function useBoxQuote(boxUrlName: string, lines: EditedLines) {
  const request: BoxQuoteRequest = useDebounced(
    { boxUrlName, lines },
    QUOTE_DELAY_MS,
  );
  return useQuery({
    queryKey: boxEditorKeys.quote(request),
    queryFn: () => boxEditorApi.quote(request),
    enabled: request.lines.length > 0,
    placeholderData: keepPreviousData,
  });
}

/** A product with its subcategory; asked only when its alternatives are wanted. */
export function useProduct(urlName: string, enabled: boolean) {
  return useQuery({
    queryKey: boxEditorKeys.product(urlName),
    queryFn: ({ signal }) => boxEditorApi.product(urlName, { signal }),
    enabled,
  });
}

export function useProducts(filters: ProductFilters, enabled = true) {
  return useQuery({
    queryKey: boxEditorKeys.products(filters),
    queryFn: ({ signal }) => boxEditorApi.products(filters, { signal }),
    enabled,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: boxEditorKeys.categories(),
    queryFn: ({ signal }) => boxEditorApi.categories({ signal }),
  });
}

/** Every product of several categories (a group can span two: soft drinks and alcohol). */
export function useCategoriesProducts(categories: string[], enabled: boolean) {
  return useQueries({
    queries: categories.map((category) => ({
      queryKey: boxEditorKeys.products({ category }),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        boxEditorApi.products({ category }, { signal }),
      enabled,
    })),
    combine: (results) => ({
      products: results.flatMap((result) => result.data?.data ?? []),
      isPending: results.some((result) => result.isPending),
    }),
  });
}
