import type { AgeStatus } from '@mixbox/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

type AgeApiOptions = { statusFails?: boolean; saveFails?: boolean };

/**
 * Renders `ui` against a stubbed /api/age-declaration: GET answers `age`,
 * POST echoes the answer sent. Either can be made to fail with a 500.
 */
export function renderWithAgeApi(
  age: AgeStatus,
  ui: ReactNode,
  { statusFails = false, saveFails = false }: AgeApiOptions = {},
) {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    const isSave = init?.method === 'POST';
    if (isSave ? saveFails : statusFails) {
      return Promise.resolve({ ok: false, status: 500 });
    }
    const answer = isSave
      ? JSON.parse(String(init?.body)).adult
        ? 'adult'
        : 'minor'
      : age;
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ age: answer }),
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);

  /** The answers POSTed so far, as their request bodies. */
  const saved = () =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'POST')
      .map(([url, init]) => [url, JSON.parse(String(init?.body))]);
  return { fetchMock, invalidate, saved };
}
