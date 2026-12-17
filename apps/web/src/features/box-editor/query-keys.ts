import type { BoxQuoteRequest, ProductFilters } from '@mixbox/contracts';
import { viewerScoped } from '../../lib/query-keys';

/**
 * Every box-editor key, under `viewerScoped`: what may be added and what the
 * box costs depend on the viewer's age, so the 18+ declaration refreshes them.
 */
export const boxEditorKeys = {
  all: [...viewerScoped, 'box-editor'] as const,
  quote: (request: BoxQuoteRequest) =>
    [...boxEditorKeys.all, 'quote', request] as const,
  product: (urlName: string) =>
    [...boxEditorKeys.all, 'product', urlName] as const,
  products: (filters: ProductFilters) =>
    [...boxEditorKeys.all, 'products', filters] as const,
  categories: () => [...boxEditorKeys.all, 'categories'] as const,
};
