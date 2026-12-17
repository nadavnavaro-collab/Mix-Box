import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiReply,
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { orderSummary } from '../../testing/checkout-fixtures';
import { OrdersRoute } from './orders-page';

// covers checkout-order-history AC9, AC11, T8

function renderOrders(url: string, routes: Record<string, ApiReply>) {
  const api = stubAuthApi(routes);
  const Wrapper = withQueryClient(createTestQueryClient());
  render(
    <Wrapper>
      <MemoryRouter initialEntries={[url]}>
        <OrdersRoute customerId="u1" />
      </MemoryRouter>
    </Wrapper>,
  );
  return api;
}

const page = (
  data = [orderSummary()],
  meta = { page: 1, limit: 10, total: data.length },
) => ok({ data, meta });

describe('OrdersRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists each order with its number, date, items, total and method', async () => {
    renderOrders('/orders', {
      'GET /api/orders?page=1&limit=10': page([
        orderSummary(),
        orderSummary({
          orderNumber: 'MX-1041',
          method: 'pickup',
          itemCount: 1,
          total: 9000,
          createdAt: '2026-11-03T10:00:00.000Z',
        }),
      ]),
    });

    const link = await screen.findByRole('link', { name: /MX-1042/ });
    expect(link).toHaveAttribute('href', '/orders/MX-1042');
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('7 בדצמבר 2026');
    expect(first).toHaveTextContent('3 פריטים');
    expect(first).toHaveTextContent('259.80');
    expect(first).toHaveTextContent('משלוח עד הבית');
    expect(second).toHaveTextContent('פריט אחד');
    expect(second).toHaveTextContent('איסוף עצמי');
    expect(
      screen.queryByRole('navigation', { name: 'עמודים' }),
    ).not.toBeInTheDocument();
  });

  it('offers the shop when there are no orders yet', async () => {
    renderOrders('/orders', { 'GET /api/orders?page=1&limit=10': page([]) });
    expect(
      await screen.findByRole('heading', { name: 'עדיין אין הזמנות' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'לחנות' })).toHaveAttribute(
      'href',
      '/shop',
    );
  });

  it('pages through more orders than fit on one page', async () => {
    renderOrders('/orders?page=2', {
      'GET /api/orders?page=2&limit=10': page([orderSummary()], {
        page: 2,
        limit: 10,
        total: 25,
      }),
    });
    const pages = await screen.findByRole('navigation', { name: 'עמודים' });
    expect(pages).toHaveTextContent('עמוד 2 מתוך 3');
    expect(within(pages).getByRole('link', { name: 'הקודם' })).toHaveAttribute(
      'href',
      '/orders',
    );
    expect(within(pages).getByRole('link', { name: 'הבא' })).toHaveAttribute(
      'href',
      '/orders?page=3',
    );
  });

  it('offers a retry when the list fails', async () => {
    renderOrders('/orders', {
      'GET /api/orders?page=1&limit=10': { status: 503 },
    });
    expect(
      await screen.findByRole('button', { name: 'לנסות שוב' }),
    ).toBeInTheDocument();
  });
});
