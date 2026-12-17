import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Layout } from '../../app/layout/layout';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boxSummaries } from '../../testing/box-fixtures';
import { HomeRoute } from './home-page';

type Answer = Promise<Partial<Response>>;

const ok = (body: unknown): Answer =>
  Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

function renderHome(boxes: Answer = ok(boxSummaries), inLayout = false) {
  const fetchMock = vi.fn((input: string) =>
    input.startsWith('/api/boxes')
      ? boxes
      : Promise.reject(new Error(`unexpected ${input}`)),
  );
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        {inLayout ? (
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomeRoute />} />
            </Route>
          </Routes>
        ) : (
          <HomeRoute />
        )}
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe('HomeRoute', () => {
  beforeEach(() => {
    // jsdom has no media playback
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(
      () => undefined,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders every section heading, top to bottom', async () => {
    renderHome();
    expect(
      screen.getByRole('heading', { level: 1, name: /הערב שלכם\..*הכל בבוקס אחד\./ }),
    ).toBeInTheDocument();
    const h2s = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(h2s).toEqual([
      'הבוקסים האהובים',
      'קטגוריות פופולריות',
      'איך זה עובד',
      'הסיפור שלנו',
    ]);
    expect(screen.getByRole('heading', { name: 'איך זה עובד' })).toHaveAttribute(
      'id',
      'how',
    );
    expect(
      screen.getByRole('heading', { name: 'בוקס מלא חוסך לכם עד 15%' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'משלוח חינם בהזמנה מעל 400 ₪' }),
    ).toBeInTheDocument();
    expect(await screen.findAllByRole('article')).toHaveLength(4);
  });

  it('sends the hero CTAs to Build Your Box and to the ready boxes', () => {
    renderHome();
    expect(screen.getByRole('link', { name: 'בנו לי בוקס' })).toHaveAttribute(
      'href',
      '/build-your-box',
    );
    expect(
      screen.getByRole('link', { name: 'לבוקסים המוכנים' }),
    ).toHaveAttribute('href', '/#popular');
    expect(document.getElementById('popular')).toBeInTheDocument();
  });

  // covers PR #55 review: section links go through the router; Layout scrolls
  it('scrolls to the ready boxes from the hero, and to "how it works" from the footer', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderHome(ok(boxSummaries), true);
    fireEvent.click(screen.getByRole('link', { name: 'לבוקסים המוכנים' }));
    expect(scrollIntoView.mock.contexts.at(-1)).toHaveAttribute('id', 'popular');
    fireEvent.click(screen.getByRole('link', { name: 'איך זה עובד' }));
    expect(scrollIntoView.mock.contexts.at(-1)).toHaveAttribute('id', 'how');
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it('offers both ways to build a box, each linking to its tab', () => {
    renderHome();
    const how = screen.getByRole('region', { name: 'איך זה עובד' });
    expect(
      within(how).getByRole('link', { name: /בחירה מהירה/ }),
    ).toHaveAttribute('href', '/build-your-box');
    expect(
      within(how).getByRole('link', { name: /ספרו לנו במילים/ }),
    ).toHaveAttribute('href', '/build-your-box?tab=ai');
  });

  it('shows the first four boxes from the API, with the from-price and a link to each', async () => {
    const fetchMock = renderHome();
    const cards = await screen.findAllByRole('article');
    expect(fetchMock).toHaveBeenCalledWith('/api/boxes', expect.anything());
    expect(cards).toHaveLength(4);

    const friends = cards[0];
    expect(
      within(friends).getByRole('heading', { name: 'Friends Night Box' }),
    ).toBeInTheDocument();
    expect(friends).toHaveTextContent('מפגש עם החבר׳ה.');
    expect(friends).toHaveTextContent('החל מ־');
    expect(friends).toHaveTextContent('268.80');
    expect(friends).toHaveTextContent('מחושב לפי מספר המשתתפים');
    expect(friends).not.toHaveTextContent('חוסכים');
    expect(
      within(friends).getByRole('link', {
        name: 'לצפייה ולהתאמה: Friends Night Box',
      }),
    ).toHaveAttribute('href', '/build-your-box?box=friends-night');

    expect(screen.queryByText('Game Night Box')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'לכל הבוקסים' }),
    ).toHaveAttribute('href', '/build-your-box');
  });

  it('shows a fixed-size box for its participants and no price until one is computed', async () => {
    renderHome();
    const date = (await screen.findAllByRole('article'))[3];
    expect(date).toHaveTextContent('לזוג · 2 משתתפים');
    expect(date).not.toHaveTextContent('החל מ־');
  });

  it('says the boxes are loading, then offers a retry when they fail', async () => {
    renderHome(Promise.resolve({ ok: false, status: 500 }));
    expect(
      within(screen.getByRole('region', { name: 'הבוקסים האהובים' })).getByRole(
        'status',
      ),
    ).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'לנסות שוב' })).toBeInTheDocument();
  });

  it('asks again when the visitor retries', async () => {
    const fetchMock = renderHome(Promise.resolve({ ok: false, status: 500 }));
    fireEvent.click(await screen.findByRole('button', { name: 'לנסות שוב' }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('says the boxes are on their way when the API has none', async () => {
    renderHome(ok([]));
    expect(await screen.findByText('הבוקסים בדרך')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('links each popular category chip to the shop, filtered', () => {
    renderHome();
    const chips = within(
      screen.getByRole('navigation', { name: 'קטגוריות פופולריות' }),
    ).getAllByRole('link');
    expect(
      chips.map((chip) => [chip.textContent, chip.getAttribute('href')]),
    ).toEqual([
      ['שתייה ומיקסרים', '/shop?category=soft-drinks'],
      ['נשנושים', '/shop?category=snacks'],
      ['משחקי מסיבה', '/shop?category=party-games'],
      ['אביזרים ומתכלים', '/shop?category=essentials'],
    ]);
  });

  it('pauses and resumes the hero video, and the button says what it will do', () => {
    renderHome();
    const pause = screen.getByRole('button', { name: 'עצירת הסרטון' });
    fireEvent.click(pause);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(pause).toHaveAccessibleName('הפעלת הסרטון');
    fireEvent.click(pause);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(pause).toHaveAccessibleName('עצירת הסרטון');
  });

  it('keeps the video still when the visitor prefers reduced motion', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })),
    );
    renderHome();
    expect(
      screen.getByRole('button', { name: 'הפעלת הסרטון' }),
    ).toBeInTheDocument();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });
});
