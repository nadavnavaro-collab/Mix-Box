import type { ProductListQuery } from '@mixbox/contracts';
import { viewerScoped } from '../../lib/query-keys';

/**
 * Every catalog query key, owned here. Each catalog answer depends on the
 * viewer's age (alcohol and adult-themed products are hidden from a guest),
 * so the whole family sits under `viewerScoped`.
 */
export const catalogKeys = {
  all: [...viewerScoped, 'catalog'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  products: (query: ProductListQuery) =>
    [...catalogKeys.all, 'products', query] as const,
  product: (urlName: string) =>
    [...catalogKeys.all, 'product', urlName] as const,
  similar: (urlName: string) =>
    [...catalogKeys.product(urlName), 'similar'] as const,
};
