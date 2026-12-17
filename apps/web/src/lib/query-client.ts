import { QueryClient } from '@tanstack/react-query';
import { shouldRetry } from './api-client';

/**
 * Defaults every query inherits. Catalog data changes rarely, so a minute of
 * freshness saves refetching on every navigation; refocusing the tab doesn't
 * refetch, since nothing on screen goes stale that fast.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: shouldRetry,
      },
    },
  });
}
