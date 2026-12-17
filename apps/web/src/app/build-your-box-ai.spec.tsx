import type { BoxSearchResult } from '@mixbox/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { preGameFor } from '../testing/box-fixtures';
import {
  dateNightEvent,
  preGameEvent,
  recommendationFor,
} from '../testing/questionnaire-fixtures';
import { App } from './app';

// This spec checks the wiring; the 2.4 s minimum wait is covered with fake
// timers in features/box-search, so here the answer shows as soon as it comes
vi.mock('../features/box-search/constants', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../features/box-search/constants')
  >()),
  SEARCH_MIN_MS: 0,
}));

const picks: BoxSearchResult = {
  kind: 'picks',
  participants: 8,
  participantsGuessed: false,
  picks: [
    {
      urlName: 'pre-game',
      title: 'פרה־גיים',
      description: 'משחק מסיבה ובקבוק.',
      imagePath: '/boxes/pre-game.svg',
      participants: 8,
    },
    {
      urlName: 'date-night',
      title: 'דייט נייט',
      description: 'משחק שיחה ויין.',
      imagePath: '/boxes/date-night.svg',
      participants: 2,
    },
  ],
};

function Location() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname + location.search}
    </output>
  );
}

/** The whole app on a stubbed API: an adult visitor, and the search answers `picks`. */
function renderApp(url: string) {
  const fetchMock = vi.fn((input: string, init?: RequestInit) => {
    const ok = (body: unknown) =>
      Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
    if (input === '/api/age-declaration') return ok({ age: 'adult' });
    if (input === '/api/event-types') return ok([preGameEvent, dateNightEvent]);
    if (input === '/api/box-search' && init?.method === 'POST') {
      return ok(picks);
    }
    const params = new URL(input, 'http://x').searchParams;
    if (input.startsWith('/api/boxes/pre-game')) {
      return ok(preGameFor(Number(params.get('participants'))));
    }
    if (input.startsWith('/api/recommendation')) {
      return ok(recommendationFor(Number(params.get('participants'))));
    }
    // The editor's quote, sizes and products: none for this test
    return Promise.resolve({ ok: false, status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[url]}>
        <App />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe('Build Your Box, the "ספרו לנו במילים" tab', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('shows the picks and opens the best one below, in the editor', async () => {
    const fetchMock = renderApp('/build-your-box?tab=ai');
    fireEvent.change(await screen.findByLabelText('איזה ערב אתם מתכננים?'), {
      target: { value: '8 חברים, מסיבת בית' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'מצאו לי חבילה' }));

    const best = await screen.findByRole('button', {
      name: '1. פרה־גיים, ל־8 משתתפים',
    });
    expect(
      screen.getByRole('button', { name: '2. דייט נייט, ל־2 משתתפים' }),
    ).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(best).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByTestId('location')).toHaveTextContent(
      'aiBox=pre-game&aiParticipants=8',
    );
    // The detailed box is the editor, as for a quick pick
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 8 משתתפים' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: 'סיכום הבוקס' }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/box-search',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('asks how many are coming, starting from the count found, and repacks the box on a change', async () => {
    renderApp('/build-your-box?tab=ai');
    fireEvent.change(await screen.findByLabelText('איזה ערב אתם מתכננים?'), {
      target: { value: '8 חברים, מסיבת בית' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'מצאו לי חבילה' }));
    expect(
      await screen.findByRole('heading', { name: 'כמה אנשים מגיעים?' }),
    ).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'פרה־גיים · 8 משתתפים' });
    const panel = screen.getByRole('tabpanel');
    fireEvent.click(
      within(panel).getByRole('button', { name: 'להוסיף משתתף' }),
    );
    expect(screen.getByTestId('location')).toHaveTextContent(
      'aiBox=pre-game&aiParticipants=9',
    );
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 9 משתתפים' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1. פרה־גיים, ל־9 משתתפים' }),
    ).toBeInTheDocument();
  });
});
