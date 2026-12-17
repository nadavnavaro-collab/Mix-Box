import type { AuthResponse, AuthUser } from '@mixbox/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import type { ReactNode } from 'react';

export const DANA: AuthUser = {
  id: 'u1',
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'dana@example.com',
  role: 'CUSTOMER',
};

export type ApiReply = { status: number; body?: unknown };

export const ok = (body?: unknown): ApiReply => ({ status: 200, body });
export const signedIn = (
  user: AuthUser = DANA,
  accessToken = 'jwt-1',
): ApiReply => ({
  status: 200,
  body: { accessToken, user } satisfies AuthResponse,
});
export const authFailure = (status: number, code?: string): ApiReply => ({
  status,
  body: code ? { statusCode: status, code, message: '' } : undefined,
});

/**
 * Stubs `fetch` with one reply per "METHOD /api/path" (a function for a
 * reply that depends on the call). Unrouted calls answer 404. `sent(route)`
 * gives the JSON bodies posted to it.
 */
export function stubAuthApi(
  routes: Record<string, ApiReply | (() => ApiReply | Promise<ApiReply>)>,
) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const route = routes[`${init?.method ?? 'GET'} ${url}`];
    const reply = typeof route === 'function' ? await route() : route;
    const { status, body } = reply ?? { status: 404 };
    return {
      ok: status >= 200 && status < 300,
      status,
      json: () =>
        body === undefined
          ? Promise.reject(new SyntaxError('no body'))
          : Promise.resolve(body),
    };
  });
  vi.stubGlobal('fetch', fetchMock);
  const callsTo = (route: string) =>
    fetchMock.mock.calls.filter(
      ([url, init]) => `${init?.method ?? 'GET'} ${url}` === route,
    );
  const sent = (route: string) =>
    callsTo(route).map(([, init]) => JSON.parse(String(init?.body)));
  return { fetchMock, callsTo, sent };
}

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

export function withQueryClient(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}
