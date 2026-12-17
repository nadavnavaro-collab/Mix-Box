import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ordersApi } from './api';
import { ordersKeys } from './query-keys';

/** The previous page stays on screen while the next one loads. */
export function useOrders(customerId: string, page: number) {
  return useQuery({
    queryKey: ordersKeys.list(customerId, page),
    queryFn: ({ signal }) => ordersApi.list(page, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** An order never changes once placed. */
export function useOrder(customerId: string, orderNumber: string) {
  return useQuery({
    queryKey: ordersKeys.order(customerId, orderNumber),
    queryFn: ({ signal }) => ordersApi.find(orderNumber, { signal }),
    staleTime: Infinity,
  });
}
