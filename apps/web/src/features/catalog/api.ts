import type {
  Category,
  Paginated,
  ProductDetail,
  ProductListQuery,
  ProductSummary,
} from '@mixbox/contracts';
import { getJson, type RequestOptions, withQuery } from '../../lib/api-client';

export const catalogApi = {
  categories: (options?: RequestOptions) =>
    getJson<Category[]>('/categories', options),
  products: (query: ProductListQuery, options?: RequestOptions) =>
    getJson<Paginated<ProductSummary>>(withQuery('/products', query), options),
  similar: (urlName: string, options?: RequestOptions) =>
    getJson<ProductSummary[]>(
      `/products/${encodeURIComponent(urlName)}/similar`,
      options,
    ),
  product: (urlName: string, options?: RequestOptions) =>
    getJson<ProductDetail>(`/products/${encodeURIComponent(urlName)}`, options),
};
