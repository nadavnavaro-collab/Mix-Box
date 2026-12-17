import { viewerScoped } from '../../lib/query-keys';

/**
 * Per customer, so the next one to log in on this browser never sees the
 * last one's orders. Checkout invalidates `all` when it places an order.
 */
export const ordersKeys = {
  all: [...viewerScoped, 'orders'] as const,
  list: (customerId: string, page: number) =>
    [...ordersKeys.all, customerId, 'list', page] as const,
  order: (customerId: string, orderNumber: string) =>
    [...ordersKeys.all, customerId, 'order', orderNumber] as const,
};
