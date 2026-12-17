import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BoxSearch } from './box-search';

const gameNight = {
  urlName: 'game-night',
  title: 'ערב משחקים',
  description: 'משחק קופסה.',
  imagePath: '/boxes/game-night.svg',
  participants: 8,
};
const picks = {
  kind: 'picks',
  participants: 8,
  participantsGuessed: false,
  picks: [
    gameNight,
    { ...gameNight, urlName: 'friends-night', title: 'ערב חברים' },
  ],
};

function renderSearch(
  answer: { status: number; body?: unknown },
  { participants = 8 }: { participants?: number } = {},
) {
  const fetchMock = vi.fn(() =>
    Promise.resolve({
      ok: answer.status === 200,
      status: answer.status,
      json: () => Promise.resolve(answer.body),
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  const showBox = vi.fn();
  const toQuickPick = vi.fn();
  const setParticipants = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BoxSearch
        showBox={showBox}
        toQuickPick={toQuickPick}
        shownBox="game-night"
        participants={participants}
        setParticipants={setParticipants}
        fixedCount={() => null}
      />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('איזה ערב אתם מתכננים?'), {
    target: { value: '  8 חברים מהעבודה  ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'מצאו לי חבילה' }));
  return { fetchMock, showBox, toQuickPick, setParticipants };
}

/** Lets `ms` pass, running the timers and the answers due by then. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/**
 * Just past the minimum: the answer is settled a timer turn after it (React
 * Query notifies on its own zero-delay timer), so allow a few milliseconds.
 */
const PAST_MINIMUM_MS = 10;

const currentStep = () =>
  screen
    .getAllByRole('listitem')
    .find((item) => item.getAttribute('aria-current') === 'step')?.textContent;

describe('BoxSearch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('posts the trimmed text and opens the best pick below', async () => {
    const { fetchMock, showBox } = renderSearch({ status: 200, body: picks });
    await wait(2400);
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־8 משתתפים' }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/box-search',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ text: '8 חברים מהעבודה' }),
      }),
    );
    expect(showBox).toHaveBeenCalledWith('game-night', 8);
  });

  it("another pick keeps the shopper's count, and the step repacks the shown box", async () => {
    const { showBox, setParticipants } = renderSearch(
      { status: 200, body: picks },
      { participants: 11 },
    );
    await wait(2400);
    fireEvent.click(
      screen.getByRole('button', { name: '2. ערב חברים, ל־11 משתתפים' }),
    );
    expect(showBox).toHaveBeenLastCalledWith('friends-night', 11);
    fireEvent.click(screen.getByRole('button', { name: 'להוריד משתתף' }));
    expect(setParticipants).toHaveBeenCalledWith(10);
  });

  it('a new search starts again from the count it found', async () => {
    const { showBox } = renderSearch(
      {
        status: 200,
        body: { ...picks, participants: 6, participantsGuessed: true },
      },
      { participants: 11 },
    );
    await wait(2400);
    expect(showBox).toHaveBeenCalledWith('game-night', 6);
  });

  it('when the search is unavailable, leads back to the quick pick', async () => {
    const { showBox, toQuickPick } = renderSearch({ status: 503 });
    await wait(2400);
    fireEvent.click(screen.getByRole('button', { name: 'לבחירה המהירה' }));
    expect(toQuickPick).toHaveBeenCalledOnce();
    expect(showBox).not.toHaveBeenCalled();
  });

  it('walks through the steps, and shows a quick answer only after about 2.4 s', async () => {
    const { fetchMock, showBox } = renderSearch({ status: 200, body: picks });
    await wait(0);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(currentStep()).toBe('קוראים את מה שכתבתם');
    await wait(800);
    expect(currentStep()).toBe('בוחרים מתוך הערבים שלנו');
    await wait(800);
    expect(currentStep()).toBe('מחשבים כמויות');
    expect(screen.getByRole('status')).toHaveTextContent('מחשבים כמויות');
    // The answer is back, but the minimum has not passed yet
    await wait(799);
    expect(
      screen.queryByRole('button', { name: /ערב משחקים/ }),
    ).not.toBeInTheDocument();
    expect(showBox).not.toHaveBeenCalled();
    await wait(PAST_MINIMUM_MS);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־8 משתתפים' }),
    ).toBeInTheDocument();
    expect(showBox).toHaveBeenCalledWith('game-night', 8);
  });

  it('keeps the last step current while a slow answer is on its way', async () => {
    let answer: (body: unknown) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((resolve) => {
            answer = (body) =>
              resolve({
                ok: true,
                status: 200,
                json: () => Promise.resolve(body),
              });
          }),
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BoxSearch
          showBox={vi.fn()}
          toQuickPick={vi.fn()}
          participants={8}
          setParticipants={vi.fn()}
          fixedCount={() => null}
        />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText('איזה ערב אתם מתכננים?'), {
      target: { value: 'ערב משחקים' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'מצאו לי חבילה' }));
    await wait(6000);
    expect(currentStep()).toBe('מחשבים כמויות');
    answer(picks);
    await wait(0);
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־8 משתתפים' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['unavailable', { status: 503 }, 'החיפוש לא זמין כרגע'],
    ['busy', { status: 429 }, 'הרבה חיפושים בזמן קצר'],
    [
      'unclear',
      { status: 200, body: { kind: 'unclear' } },
      'איזה ערב אתם מתכננים?',
    ],
    [
      'off-topic',
      { status: 200, body: { kind: 'off-topic' } },
      'אנחנו עוזרים רק בבחירת בוקס לערב',
    ],
  ] as const)(
    'a quick %s answer waits the same minimum',
    async (_kind, answer, title) => {
      renderSearch(answer);
      await wait(2399);
      expect(
        screen.queryByText(title, { selector: 'strong' }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('list')).toBeInTheDocument();
      await wait(PAST_MINIMUM_MS);
      expect(
        screen.getByText(title, { selector: 'strong' }),
      ).toBeInTheDocument();
    },
  );
});
