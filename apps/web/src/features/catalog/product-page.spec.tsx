import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { colaDetail, tonic } from '../../testing/catalog-fixtures';
import { ProductRoute } from './product-page';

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
  response: Partial<Response>,
  similar: unknown[] = [],
) {
  // The page also asks for similar products; answer those separately
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string) =>
      Promise.resolve(
        input.endsWith('/similar')
          ? { ok: true, json: () => Promise.resolve(similar) }
          : response,
      ),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route
            path="/products/:urlName"
            element={
              <ProductRoute
                notFoundHint={HINT}
                addToCart={(variant) => (
                  <button type="button">{`לסל: ${variant.label}`}</button>
                )}
              />
            }
          />
        </Routes>
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const ok = { ok: true, json: () => Promise.resolve(colaDetail) };

describe('ProductRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the product with the default size', async () => {
    renderRoute('/products/cola', ok);
    expect(
      await screen.findByRole('heading', { name: 'קולה' }),
    ).toBeInTheDocument();
    expect(screen.getByText('הקלאסיקה של כל ערב.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1.5 ל׳' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.body).toHaveTextContent('8.90');
  });

  it('opens the size from the URL and keeps a new pick in the URL', async () => {
    renderRoute('/products/cola?size=3', ok);
    expect(
      await screen.findByRole('button', { name: '6×330 מ״ל' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(document.body).toHaveTextContent('24.90');

    fireEvent.click(screen.getByRole('button', { name: '1.5 ל׳' }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/products/cola?size=1',
    );
    expect(document.body).toHaveTextContent('8.90');
  });

  // covers persistent-cart AC9, T13
  it('gives the cart button the selected size', async () => {
    renderRoute('/products/cola?size=3', ok);
    expect(
      await screen.findByRole('button', { name: 'לסל: 6×330 מ״ל' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '1.5 ל׳' }));
    expect(
      screen.getByRole('button', { name: 'לסל: 1.5 ל׳' }),
    ).toBeInTheDocument();
  });

  it('replaces a sold-out size in the URL with the size shown', async () => {
    renderRoute('/products/cola?size=2', ok);
    await screen.findByRole('heading', { name: 'קולה' });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/products/cola?size=1',
    );
  });

  it('keeps other parameters when the size changes', async () => {
    renderRoute('/products/cola?ref=shop', ok);
    fireEvent.click(await screen.findByRole('button', { name: '6×330 מ״ל' }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/products/cola?ref=shop&size=3',
    );
  });

  it('selects a size from its thumbnail', async () => {
    renderRoute('/products/cola', ok);
    fireEvent.click(
      await screen.findByRole('button', { name: 'תמונה: 6×330 מ״ל' }),
    );
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/products/cola?size=3',
    );
  });

  it('shows a sold-out size disabled', async () => {
    renderRoute('/products/cola', ok);
    const soldOut = await screen.findByRole('button', {
      name: '2 ל׳ — אזל מהמלאי',
    });
    expect(soldOut).toBeDisabled();
  });

  it('shows similar products under the product', async () => {
    renderRoute('/products/cola', ok, [tonic]);
    expect(
      await screen.findByRole('heading', { name: 'מוצרים דומים' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'לעמוד המוצר: טוניק' }),
    ).toBeInTheDocument();
  });

  it('shows not found for a 404', async () => {
    renderRoute('/products/vodka', { ok: false, status: 404 });
    expect(
      await screen.findByRole('heading', { name: 'לא מצאנו את הדף הזה' }),
    ).toBeInTheDocument();
    expect(screen.getByText('רמז 18+')).toBeInTheDocument();
  });

  it('shows an error for other failures', async () => {
    renderRoute('/products/cola', { ok: false, status: 500 });
    expect(await screen.findByRole('alert')).toHaveTextContent('משהו השתבש');
  });
});
