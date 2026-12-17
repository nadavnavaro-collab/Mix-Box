import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiReply,
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import {
  cartWith,
  emptyCart,
  hiddenLine,
  looseCola,
} from '../../testing/cart-fixtures';
import { CartRoute } from './cart-page';

// covers persistent-cart AC2, AC3, AC4, AC9, T14

function renderCart(routes: Record<string, ApiReply>) {
  const api = stubAuthApi(routes);
  const Wrapper = withQueryClient(createTestQueryClient());
  render(
    <Wrapper>
      <MemoryRouter>
        <CartRoute />
      </MemoryRouter>
    </Wrapper>,
  );
  return api;
}

const totals = () => screen.getByRole('complementary', { name: 'סיכום הסל' });

describe('CartRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the boxes, the loose items and the totals', async () => {
    renderCart({ 'GET /api/cart': ok(cartWith()) });

    expect(
      await screen.findByRole('article', { name: 'פרה־גיים' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'קולה' })).toBeInTheDocument();
    expect(totals()).toHaveTextContent('249.80');
    expect(totals()).toHaveTextContent('20.00');
    expect(totals()).toHaveTextContent('229.80');
  });

  it('offers to build a box or to shop when the cart is empty', async () => {
    renderCart({ 'GET /api/cart': ok(emptyCart) });

    expect(
      await screen.findByRole('heading', { name: 'הסל ריק' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'בנו בוקס' })).toHaveAttribute(
      'href',
      '/build-your-box',
    );
    expect(screen.getByRole('link', { name: 'לחנות' })).toHaveAttribute(
      'href',
      '/shop',
    );
  });

  it('shows an error with a retry when the cart fails to load', async () => {
    renderCart({ 'GET /api/cart': { status: 503 } });
    expect(
      await screen.findByRole('button', { name: 'לנסות שוב' }),
    ).toBeInTheDocument();
  });

  it('sets a new quantity and shows the cart the server answers', async () => {
    const api = renderCart({
      'GET /api/cart': ok(cartWith()),
      'PATCH /api/cart/items/11': ok(
        cartWith({ items: [looseCola({ quantity: 3, lineTotal: 7470 })] }),
      ),
    });

    fireEvent.click(
      await screen.findByRole('button', { name: 'להוסיף קולה 6×330 מ״ל' }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole('listitem', { name: 'קולה 6×330 מ״ל' }),
      ).toHaveTextContent('74.70'),
    );
    expect(api.sent('PATCH /api/cart/items/11')).toEqual([{ quantity: 3 }]);
  });

  it('says how many are left when the stock refuses the change', async () => {
    renderCart({
      'GET /api/cart': ok(cartWith()),
      'PATCH /api/cart/items/11': {
        status: 409,
        body: {
          statusCode: 409,
          code: 'STOCK_EXCEEDED',
          message: '',
          variantId: 3,
          available: 2,
        },
      },
    });

    fireEvent.click(
      await screen.findByRole('button', { name: 'להוסיף קולה 6×330 מ״ל' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'נשארו רק 2 במלאי',
    );
  });

  it('removes a loose item and a box', async () => {
    const api = renderCart({
      'GET /api/cart': ok(cartWith({ items: [looseCola(), hiddenLine] })),
      'DELETE /api/cart/items/12': ok(cartWith()),
      'DELETE /api/cart/boxes/21': ok(cartWith({ boxes: [] })),
    });

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'הסרת המוצר שדורש אישור גיל מהסל',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText('דורש אישור גיל 18+')).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'הסרת פרה־גיים מהסל' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('article', { name: 'פרה־גיים' }),
      ).not.toBeInTheDocument(),
    );
    expect(api.callsTo('DELETE /api/cart/items/12')).toHaveLength(1);
    expect(api.callsTo('DELETE /api/cart/boxes/21')).toHaveLength(1);
    expect(
      within(screen.getByRole('list', { name: 'מוצרים בודדים' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(1);
  });

  // covers checkout-order-history AC10, T7: the way to checkout, held back while a line has an issue
  it('links to checkout from the totals', async () => {
    renderCart({ 'GET /api/cart': ok(cartWith()) });
    const toCheckout = await screen.findByRole('link', { name: 'לתשלום' });
    expect(toCheckout).toHaveAttribute('href', '/checkout');
    expect(within(totals()).getByRole('link', { name: 'לתשלום' })).toBe(
      toCheckout,
    );
  });

  it('holds checkout back while a line has an issue, and says why', async () => {
    renderCart({
      'GET /api/cart': ok(
        cartWith({ items: [looseCola({ issue: { code: 'out-of-stock' } })] }),
      ),
    });
    const toCheckout = await screen.findByRole('button', { name: 'לתשלום' });
    expect(toCheckout).toBeDisabled();
    expect(toCheckout).toHaveAccessibleDescription(
      'עד שהפריטים עם ההודעה יסודרו, אי אפשר לעבור לתשלום.',
    );
    // covers prominent errors: checkout waiting is a warning, not a failure
    expect(
      within(totals()).getByRole('status', {
        name: 'עד שהפריטים עם ההודעה יסודרו, אי אפשר לעבור לתשלום.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'לתשלום' }),
    ).not.toBeInTheDocument();
  });

  it('offers no checkout for an empty cart', async () => {
    renderCart({ 'GET /api/cart': ok(emptyCart) });
    await screen.findByRole('heading', { name: 'הסל ריק' });
    expect(
      screen.queryByRole('link', { name: 'לתשלום' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'לתשלום' }),
    ).not.toBeInTheDocument();
  });
});
