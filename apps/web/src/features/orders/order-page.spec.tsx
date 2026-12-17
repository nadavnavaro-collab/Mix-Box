import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiReply,
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { orderView } from '../../testing/checkout-fixtures';
import { OrderRoute } from './order-page';

// covers checkout-order-history AC8, AC9, AC11, T8 (S14)

function renderOrder(url: string, routes: Record<string, ApiReply>) {
  const api = stubAuthApi(routes);
  const Wrapper = withQueryClient(createTestQueryClient());
  render(
    <Wrapper>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route
            path="/orders/:orderNumber"
            element={<OrderRoute customerId="u1" />}
          />
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  );
  return api;
}

describe('OrderRoute', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the order as it was placed: lines, totals, method and address', async () => {
    renderOrder('/orders/MX-1042', {
      'GET /api/orders/MX-1042': ok(orderView()),
    });

    expect(
      await screen.findByRole('heading', { name: 'הזמנה MX-1042' }),
    ).toBeInTheDocument();
    expect(screen.getByText('7 בדצמבר 2026')).toBeInTheDocument();
    const box = screen.getByRole('article', { name: 'פרה־גיים' });
    expect(box).toHaveTextContent('4 משתתפים');
    expect(box).toHaveTextContent('מיקס מוקטיילים');
    expect(box).toHaveTextContent('הנחת בוקס 10%');
    expect(box).toHaveTextContent('180.00');
    expect(screen.getByText('קולה')).toBeInTheDocument();

    const totals = screen.getByRole('complementary', { name: 'פירוט' });
    expect(totals).toHaveTextContent('249.80');
    expect(totals).toHaveTextContent('20.00');
    expect(totals).toHaveTextContent('30.00');
    expect(totals).toHaveTextContent('259.80');

    expect(screen.getByText('משלוח עד הבית')).toBeInTheDocument();
    expect(
      screen.getByText('דיזנגוף 120, דירה 8, קומה 3, תל אביב'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('הכתובת נשמרה כפי שהייתה בזמן ההזמנה.'),
    ).toBeInTheDocument();
    // The phone reads as the customer typed it at checkout, not as raw digits
    expect(screen.getByText('050-1234567')).toBeInTheDocument();
    // The quantity keeps "×N" in that order inside right-to-left text
    expect(screen.getAllByText(/⁦×\d+⁩/).length).toBeGreaterThan(0);
    expect(within(totals).getByText('משלוח')).toBeInTheDocument();
  });

  it('shows the pickup point and free delivery for pickup', async () => {
    renderOrder('/orders/MX-1042', {
      'GET /api/orders/MX-1042': ok(
        orderView({
          method: 'pickup',
          address: null,
          pickupPoint: 'אלנבי 105, תל אביב',
          boxes: [],
          totals: {
            regularTotal: 4980,
            discount: 0,
            deliveryFee: 0,
            total: 4980,
          },
        }),
      ),
    });
    const totals = await screen.findByRole('complementary', { name: 'פירוט' });
    expect(screen.getAllByText('איסוף עצמי')).toHaveLength(2);
    expect(screen.getByText('אלנבי 105, תל אביב')).toBeInTheDocument();
    expect(within(totals).getByText('חינם')).toBeInTheDocument();
    // A pickup order's fee row is named for pickup, as at checkout
    expect(within(totals).getByText('איסוף עצמי')).toBeInTheDocument();
    expect(totals).not.toHaveTextContent('משלוח');
    expect(totals).not.toHaveTextContent('הנחת בוקס');
  });

  it('names a box built from scratch', async () => {
    const order = orderView();
    renderOrder('/orders/MX-1042', {
      'GET /api/orders/MX-1042': ok(
        orderView({ boxes: [{ ...order.boxes[0], readyMade: null }] }),
      ),
    });
    expect(
      await screen.findByRole('article', { name: 'בוקס בהתאמה אישית' }),
    ).toBeInTheDocument();
  });

  it("says another customer's order is not found, with a way back", async () => {
    renderOrder('/orders/MX-9999', {
      'GET /api/orders/MX-9999': { status: 404 },
    });
    expect(
      await screen.findByRole('heading', { name: 'לא מצאנו את הדף הזה' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'להזמנות שלי' })).toHaveAttribute(
      'href',
      '/orders',
    );
  });

  it('offers a retry when the order fails to load', async () => {
    renderOrder('/orders/MX-1042', {
      'GET /api/orders/MX-1042': { status: 503 },
    });
    expect(
      await screen.findByRole('button', { name: 'לנסות שוב' }),
    ).toBeInTheDocument();
  });
});
