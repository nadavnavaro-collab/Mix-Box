import type { ProductFilters, ProductSort } from './catalog';
import type { PageQuery } from './pagination';

/**
 * The one query shape of `GET /api/products`. It travels as-is from the web
 * hook, through the API's DTO, to the query builder, as nested query
 * parameters (`?filters[category]=snacks&search=cola&sort=priceAsc`): a GET
 * keeps responses cacheable and requests copyable. A new way to narrow or
 * order the list is a field here, not a new endpoint.
 */
export interface ProductListQuery {
  filters?: ProductFilters;
  /** Free text, matched against product, subcategory and category names. */
  search?: string;
  sort?: ProductSort;
  pagination?: PageQuery;
}
