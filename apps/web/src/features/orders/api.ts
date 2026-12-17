import type { OrderSummary, OrderView, Paginated } from '@mixbox/contracts';
import { getJson, type RequestOptions, withQuery } from '../../lib/api-client';
import { ORDERS_PAGE_LIMIT } from './order-pages';

export const ordersApi = {
  list: (page: number, options?: RequestOptions) =>
    getJson<Paginated<OrderSummary>>(
      withQuery('/orders', { page, limit: ORDERS_PAGE_LIMIT }),
      options,
    ),
  find: (orderNumber: string, options?: RequestOptions) =>
    getJson<OrderView>(`/orders/${encodeURIComponent(orderNumber)}`, options),
};
