import type {
  BoxQuote,
  BoxQuoteRequest,
  Category,
  Paginated,
  ProductDetail,
  ProductFilters,
  ProductSummary,
} from '@mixbox/contracts';
import { MAX_PAGE_LIMIT } from '@mixbox/contracts';
import {
  getJson,
  postJson,
  type RequestOptions,
  withQuery,
} from '../../lib/api-client';

export const boxEditorApi = {
  /** Prices an edited box; changes nothing on the server. */
  quote: (request: BoxQuoteRequest) =>
    postJson<BoxQuote>('/box-quote', request),
  /** A product with all its sizes (the line's size chips). */
  product: (urlName: string, options?: RequestOptions) =>
    getJson<ProductDetail>(`/products/${encodeURIComponent(urlName)}`, options),
  /** Products to replace with or add, the viewer's age rule applied by the API. */
  products: (filters: ProductFilters, options?: RequestOptions) =>
    getJson<Paginated<ProductSummary>>(
      withQuery('/products', {
        filters,
        pagination: { limit: MAX_PAGE_LIMIT },
      }),
      options,
    ),
  categories: (options?: RequestOptions) =>
    getJson<Category[]>('/categories', options),
};
