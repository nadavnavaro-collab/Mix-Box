import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { categories, cola } from '../../testing/catalog-fixtures';
import { ShopRoute } from './shop-page';

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

const onePage = { data: [cola], meta: { page: 1, limit: 100, total: 1 } };
const emptyPage = { data: [], meta: { page: 1, limit: 100, total: 0 } };

/** Answers each products request; a promise holds the answer back. */
type ProductsAnswer = (url: string) => unknown;

const always =
  (page: unknown): ProductsAnswer =>
  () =>
    page;

/** A products answer the test releases by hand, to look at the page while it loads. */
function held(page: unknown) {
  let release: () => void = () => undefined;
  const answer = new Promise((resolve) => {
    release = () => resolve(page);
  });
  return { answer, release: () => release() };
}

function renderRoute(url: string, products: ProductsAnswer = always(onePage)) {
  const fetchMock = vi.fn(async (input: string) => {
    const isCategories = input.startsWith('/api/categories');
    const body = isCategories ? categories : await products(input);
    return { ok: true, json: () => Promise.resolve(body) };
  });
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <ShopRoute />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchMock;
}

const location = () => screen.getByTestId('location');

describe('ShopRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for the category in the URL and the whole catalog page', async () => {
    const fetchMock = renderRoute('/shop?category=snacks');
    expect(await screen.findByText('מוצר אחד')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/products?filters[category]=snacks&pagination[limit]=100',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('turns search, in stock and sort in the URL into the list query', async () => {
    const fetchMock = renderRoute('/shop?q=cola&inStock=1&sort=priceAsc');
    expect(await screen.findByText('מוצר אחד עבור "cola"')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/products?filters[inStock]=true&search=cola&sort=priceAsc&pagination[limit]=100',
      expect.anything(),
    );
    expect(screen.getByRole('searchbox', { name: 'חיפוש' })).toHaveValue(
      'cola',
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('combobox', { name: 'מיון' })).toHaveValue(
      'priceAsc',
    );
  });

  it('ignores an unknown sort in a shared link', async () => {
    const fetchMock = renderRoute('/shop?sort=popular');
    await screen.findByText('מוצר אחד');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/products?pagination[limit]=100',
      expect.anything(),
    );
  });

  it('keeps other parameters when the category changes', async () => {
    renderRoute('/shop?ref=home&category=snacks');
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'שתייה קלה ומיקסרים, 12 מוצרים',
      }),
    );
    expect(location()).toHaveTextContent('?ref=home&category=soft-drinks');
  });

  it('puts the typed search in the URL once typing stops', async () => {
    renderRoute('/shop?ref=home');
    fireEvent.change(await screen.findByRole('searchbox'), {
      target: { value: '  cola ' },
    });
    expect(location()).toHaveTextContent('?ref=home');
    await waitFor(() =>
      expect(location()).toHaveTextContent('?ref=home&q=cola'),
    );
  });

  it('keeps a trailing space while typing a second word', async () => {
    renderRoute('/shop');
    const box = await screen.findByRole('searchbox');
    fireEvent.change(box, { target: { value: 'קוקה ' } });
    await waitFor(() =>
      expect(location()).toHaveTextContent(`?q=${encodeURIComponent('קוקה')}`),
    );
    expect(box).toHaveValue('קוקה ');
  });

  it('trims a shared search and cuts it to what the API accepts', async () => {
    const fetchMock = renderRoute(`/shop?q=${'a'.repeat(70)}%20`);
    await screen.findByText(/מוצר אחד/);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/products?search=${'a'.repeat(60)}&pagination[limit]=100`,
      expect.anything(),
    );
  });

  it('keeps the results on screen while a new query loads', async () => {
    renderRoute('/shop');
    await screen.findByText('מוצר אחד');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.queryByText('טוענים מוצרים…')).not.toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('describes the results on screen while a cleared search loads', async () => {
    const all = held(onePage);
    renderRoute('/shop?q=xyz', (url) =>
      url.includes('search=') ? emptyPage : all.answer,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'ניקוי הסינון' }),
    );
    // The old, empty answer is still on screen: it stays "no matches",
    // never the empty-shop message
    expect(screen.queryByText('אין כאן מוצרים כרגע')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'לא מצאנו מוצרים שמתאימים' }),
    ).toBeInTheDocument();
    all.release();
    expect(await screen.findByText('מוצר אחד')).toBeInTheDocument();
  });

  it('keeps the result line true to the results while a new search loads', async () => {
    const searched = held(onePage);
    renderRoute('/shop', (url) =>
      url.includes('search=')
        ? searched.answer
        : { data: [cola, cola], meta: { page: 1, limit: 100, total: 2 } },
    );
    await screen.findByText('2 מוצרים');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'cola' },
    });
    await waitFor(() => expect(location()).toHaveTextContent('?q=cola'));
    expect(screen.getByText('2 מוצרים')).toBeInTheDocument();
    expect(screen.queryByText(/עבור "cola"/)).not.toBeInTheDocument();
    searched.release();
    expect(await screen.findByText('מוצר אחד עבור "cola"')).toBeInTheDocument();
  });

  it('keeps in stock and sort in the URL', async () => {
    renderRoute('/shop');
    fireEvent.click(await screen.findByRole('checkbox'));
    expect(location()).toHaveTextContent('?inStock=1');
    fireEvent.change(screen.getByRole('combobox', { name: 'מיון' }), {
      target: { value: 'name' },
    });
    expect(location()).toHaveTextContent('?inStock=1&sort=name');
  });

  it('clears search, category and stock but keeps the sort', async () => {
    renderRoute(
      '/shop?ref=home&category=snacks&q=xyz&inStock=1&sort=name',
      always(emptyPage),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'ניקוי הסינון' }),
    );
    expect(location()).toHaveTextContent('?ref=home&sort=name');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });
});
