import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  couplesGames,
  dateNightEvent,
  preGameEvent,
  recommendationFor,
} from '../../testing/questionnaire-fixtures';
import { preGameFor } from '../../testing/box-fixtures';
import {
  type AiPanelActions,
  BuildYourBoxRoute,
  type BuildYourBoxRouteProps,
} from './build-your-box-page';

const HINT = <p>רמז 18+</p>;

function Location() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname + location.search}
    </output>
  );
}

function renderRoute(
  url: string,
  {
    recommendationStatus = 200,
    boxStatus = 200,
    ai,
    boxView,
  }: {
    recommendationStatus?: number;
    boxStatus?: number;
    ai?: BuildYourBoxRouteProps['ai'];
    boxView?: BuildYourBoxRouteProps['boxView'];
  } = {},
) {
  const fetchMock = vi.fn((input: string) => {
    const ok = (body: unknown) =>
      Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
    if (input === '/api/event-types') return ok([preGameEvent, dateNightEvent]);
    const params = new URL(input, 'http://x').searchParams;
    if (input.startsWith('/api/boxes/')) {
      if (boxStatus !== 200)
        return Promise.resolve({ ok: false, status: boxStatus });
      return ok(preGameFor(Number(params.get('participants'))));
    }
    if (recommendationStatus !== 200)
      return Promise.resolve({ ok: false, status: recommendationStatus });
    const isDate = params.get('eventType') === 'date-night';
    const participants = isDate ? 2 : Number(params.get('participants'));
    return ok(recommendationFor(participants, isDate ? couplesGames : null));
  });
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <BuildYourBoxRoute notFoundHint={HINT} ai={ai} boxView={boxView} />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchMock;
}
const requested = (fetchMock: ReturnType<typeof renderRoute>) =>
  fetchMock.mock.calls.map(([url]) => url);
const location = () => screen.getByTestId('location');
const BUILD = 'בנו לי בוקס';

describe('BuildYourBoxRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opens on the first event, with what is in its box, and builds it from there', async () => {
    const fetchMock = renderRoute('/build-your-box');
    expect(
      await screen.findByRole('region', { name: 'בוקסים לפי סוג ערב' }),
    ).toHaveTextContent('1 מתוך 2');
    expect(
      screen.getByRole('heading', { name: preGameEvent.title }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pre-Game Box')).toBeInTheDocument();
    expect(
      await screen.findByText('מה בבוקס · ל־6 משתתפים'),
    ).toBeInTheDocument();
    expect(screen.getByText('קולה ×3')).toBeInTheDocument();
    expect(requested(fetchMock)).toEqual([
      '/api/event-types',
      '/api/recommendation?eventType=pre-game&participants=6',
    ]);
    expect(
      screen.queryByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: BUILD }));
    expect(location()).toHaveTextContent(
      '/build-your-box?event=pre-game&built=1',
    );
    expect(
      await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).toBeInTheDocument();
  });

  it('a card chooses the event, and "בנו לי בוקס" shows the detailed box', async () => {
    renderRoute('/build-your-box?participants=8');
    fireEvent.click(
      await screen.findByRole('button', { name: 'פרה־גיים / מסיבת בית' }),
    );
    expect(location()).toHaveTextContent(
      '/build-your-box?participants=8&event=pre-game',
    );
    fireEvent.click(screen.getByRole('button', { name: BUILD }));
    expect(location()).toHaveTextContent(
      '/build-your-box?participants=8&event=pre-game&built=1',
    );
    expect(
      await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^פרה־גיים ל־8 משתתפים:/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'פרה־גיים · 8 משתתפים' }),
    ).toBeInTheDocument();
  });

  it('the arrows and dots move the carousel and choose that event', async () => {
    renderRoute('/build-your-box');
    fireEvent.click(await screen.findByRole('button', { name: 'הבוקס הבא' }));
    expect(location()).toHaveTextContent('event=date-night');
    expect(
      screen.getByRole('heading', { name: dateNightEvent.title }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'הבוקס הקודם' }));
    expect(location()).toHaveTextContent('event=pre-game');
    fireEvent.click(screen.getByRole('button', { name: 'מעבר לערב זוגי' }));
    expect(location()).toHaveTextContent('event=date-night');
  });

  it('a built box follows a new count, in the URL', async () => {
    const fetchMock = renderRoute(
      '/build-your-box?event=pre-game&participants=7&built=1',
    );
    await screen.findByRole('heading', { name: 'פרה־גיים · 7 משתתפים' });
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף משתתף' }));
    expect(location()).toHaveTextContent('participants=8');
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 8 משתתפים' }),
    ).toBeInTheDocument();
    expect(requested(fetchMock)).toContain(
      '/api/recommendation?eventType=pre-game&participants=8',
    );
  });

  it('fixes Date Night at 2 and offers Couples Games on the same screen', async () => {
    renderRoute('/build-your-box?event=date-night&participants=10&built=1');
    expect(
      await screen.findByText('הבוקס הזה מיועד ל־2 משתתפים.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'להוסיף משתתף' })).toBeDisabled();
    expect(
      await screen.findByText(/או אולי דווקא משחקי זוגות\?/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'לבוקס הזה' })).toHaveAttribute(
      'href',
      '/build-your-box?box=couples-games&participants=2&event=date-night',
    );
  });

  it('shows a box chosen directly, packed for the count', async () => {
    const fetchMock = renderRoute(
      '/build-your-box?box=pre-game&participants=7',
    );
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 7 משתתפים' }),
    ).toBeInTheDocument();
    expect(requested(fetchMock)).toContain(
      '/api/boxes/pre-game?participants=7',
    );
  });

  it('shows not found, with the 18+ hint, for an unknown box', async () => {
    renderRoute('/build-your-box?box=wedding', { boxStatus: 404 });
    expect(
      await screen.findByRole('heading', { name: 'לא מצאנו את הדף הזה' }),
    ).toBeInTheDocument();
    expect(screen.getByText('רמז 18+')).toBeInTheDocument();
  });

  it('shows an error with a retry for other failures', async () => {
    renderRoute('/build-your-box?event=pre-game&built=1', {
      recommendationStatus: 500,
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('משהו השתבש');
  });

  it('with the AI panel, shows the two tabs and keeps the chosen one in the URL', async () => {
    const ai = vi.fn(({ showBox }: AiPanelActions) => (
      <button type="button" onClick={() => showBox('pre-game', 5)}>
        פאנל AI
      </button>
    ));
    renderRoute('/build-your-box', { ai });
    const aiTab = await screen.findByRole('tab', { name: /ספרו לנו במילים/ });
    expect(screen.getByRole('tab', { name: /בחירה מהירה/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(aiTab);
    expect(location()).toHaveTextContent('tab=ai');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('פאנל AI');
    expect(
      screen.queryByRole('region', { name: 'בוקסים לפי סוג ערב' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'פאנל AI' }));
    expect(location()).toHaveTextContent('aiBox=pre-game&aiParticipants=5');
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 5 משתתפים' }),
    ).toBeInTheDocument();
  });

  it('without the AI panel, is the quick pick alone', async () => {
    renderRoute('/build-your-box');
    await screen.findByRole('region', { name: 'בוקסים לפי סוג ערב' });
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it("gives the AI panel its box's count to change, and which boxes are made for a set count", async () => {
    const ai = ({ participants, setParticipants, fixedCount }: AiPanelActions) => (
      <>
        <p>{`ל־${participants}, דייט: ${fixedCount('date-night')}, פרה: ${fixedCount('pre-game')}`}</p>
        <button type="button" onClick={() => setParticipants(9)}>
          ל־9
        </button>
      </>
    );
    renderRoute('/build-your-box?tab=ai&aiBox=pre-game&aiParticipants=7', {
      ai,
    });
    expect(
      await screen.findByText('ל־7, דייט: 2, פרה: null'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ל־9' }));
    expect(location()).toHaveTextContent('aiBox=pre-game&aiParticipants=9');
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 9 משתתפים' }),
    ).toBeInTheDocument();
  });

  it('each tab shows only its own box, and switching keeps the other one', async () => {
    const ai = ({ showBox }: AiPanelActions) => (
      <button type="button" onClick={() => showBox('pre-game', 5)}>
        פאנל AI
      </button>
    );
    renderRoute('/build-your-box?event=pre-game&participants=7&built=1', {
      ai,
    });
    expect(
      await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).toBeInTheDocument();
    // The quick pick's box doesn't follow to the other tab
    fireEvent.click(screen.getByRole('tab', { name: /ספרו לנו במילים/ }));
    expect(
      screen.queryByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).not.toBeInTheDocument();
    // An AI pick shows there, and not on the quick pick
    fireEvent.click(screen.getByRole('button', { name: 'פאנל AI' }));
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 5 משתתפים' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /בחירה מהירה/ }));
    expect(
      screen.queryByRole('heading', { name: 'פרה־גיים · 5 משתתפים' }),
    ).not.toBeInTheDocument();
  });

  // covers QA bug: after an AI search the quick pick lost its box and slide
  it("an AI pick keeps the quick pick's box, slide and count, and back again", async () => {
    const ai = ({ showBox }: AiPanelActions) => (
      <button type="button" onClick={() => showBox('chill', 5)}>
        פאנל AI
      </button>
    );
    renderRoute('/build-your-box?event=date-night&participants=2&built=1', {
      ai,
    });
    await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' });
    fireEvent.click(screen.getByRole('tab', { name: /ספרו לנו במילים/ }));
    fireEvent.click(screen.getByRole('button', { name: 'פאנל AI' }));
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 5 משתתפים' }),
    ).toBeInTheDocument();
    const url = location().textContent ?? '';
    expect(url).toContain('event=date-night');
    expect(url).toContain('built=1');
    expect(url).toContain('participants=2');
    expect(url).toContain('aiBox=chill&aiParticipants=5');

    fireEvent.click(screen.getByRole('tab', { name: /בחירה מהירה/ }));
    expect(
      await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'בוקסים לפי סוג ערב' }),
    ).toHaveTextContent('2 מתוך 2');
    expect(
      screen.queryByRole('heading', { name: 'פרה־גיים · 5 משתתפים' }),
    ).not.toBeInTheDocument();

    // and the AI tab still has its pick
    fireEvent.click(screen.getByRole('tab', { name: /ספרו לנו במילים/ }));
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 5 משתתפים' }),
    ).toBeInTheDocument();
  });

  it('tells the box view which tab the box belongs to, so each keeps its own edit', async () => {
    const ai = ({ showBox }: AiPanelActions) => (
      <button type="button" onClick={() => showBox('pre-game', 7)}>
        פאנל AI
      </button>
    );
    const boxView = vi.fn(
      (box: { urlName: string }, _busy: boolean, tab: string) => (
        <p>{`${tab}:${box.urlName}`}</p>
      ),
    );
    renderRoute('/build-your-box?box=pre-game&participants=7', {
      ai,
      boxView,
    });
    expect(await screen.findByText('pick:pre-game')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /ספרו לנו במילים/ }));
    fireEvent.click(screen.getByRole('button', { name: 'פאנל AI' }));
    expect(await screen.findByText('ai:pre-game')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /בחירה מהירה/ }));
    expect(await screen.findByText('pick:pre-game')).toBeInTheDocument();
  });

  it("a box alone in the URL is the quick pick's (a link from Home)", async () => {
    renderRoute('/build-your-box?box=pre-game&participants=7', {
      ai: () => <p>פאנל AI</p>,
    });
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 7 משתתפים' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /בחירה מהירה/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  // covers review: the URL stores that the event's box was built, not a box
  // inferred from the event
  it("the alternative link opens that box on its own, not as the event's", async () => {
    const fetchMock = renderRoute(
      '/build-your-box?box=couples-games&participants=2&event=date-night',
    );
    expect(
      await screen.findByRole('heading', { name: 'פרה־גיים · 2 משתתפים' }),
    ).toBeInTheDocument();
    expect(requested(fetchMock)).toContain(
      '/api/boxes/couples-games?participants=2',
    );
    expect(
      screen.queryByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).not.toBeInTheDocument();
  });

  it('"בנו לי בוקס" after a box chosen directly shows the event\'s box instead', async () => {
    renderRoute(
      '/build-your-box?box=couples-games&participants=2&event=date-night',
    );
    await screen.findByRole('heading', { name: 'פרה־גיים · 2 משתתפים' });
    fireEvent.click(screen.getByRole('button', { name: BUILD }));
    expect(location()).toHaveTextContent(
      '/build-your-box?participants=2&event=date-night&built=1',
    );
    expect(
      await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).toBeInTheDocument();
  });

  it('another slide drops the built box until it is built again', async () => {
    renderRoute('/build-your-box?event=pre-game&participants=7&built=1');
    await screen.findByRole('heading', { name: 'הבוקס שמתאים לכם' });
    fireEvent.click(screen.getByRole('button', { name: 'הבוקס הבא' }));
    expect(location()).toHaveTextContent(
      '/build-your-box?event=date-night&participants=7',
    );
    expect(
      screen.queryByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).not.toBeInTheDocument();
  });

  it('an event without "built" shows its slide, and no box yet', async () => {
    const fetchMock = renderRoute('/build-your-box?event=pre-game');
    expect(
      await screen.findByText('מה בבוקס · ל־6 משתתפים'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'הבוקס שמתאים לכם' }),
    ).not.toBeInTheDocument();
    expect(requested(fetchMock)).not.toContainEqual(
      expect.stringContaining('/api/boxes/'),
    );
  });
});
