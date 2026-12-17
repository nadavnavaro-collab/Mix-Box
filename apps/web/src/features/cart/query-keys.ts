import { viewerScoped } from '../../lib/query-keys';

/**
 * The cart, under `viewerScoped`: its prices and which lines are hidden
 * follow the 18+ answer. The auth feature refetches it after login and
 * logout, since the server joins a guest cart into the customer's.
 */
export const cartKeys = {
  all: [...viewerScoped, 'cart'] as const,
  cart: () => [...cartKeys.all, 'view'] as const,
  /** Every cart write's mutation key, to tell when writes overlap. */
  writes: () => [...cartKeys.all, 'write'] as const,
};
