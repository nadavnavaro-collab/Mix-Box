import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../lib/access-token';
import {
  type ApiReply,
  authFailure,
  createTestQueryClient,
  ok,
  signedIn,
  stubAuthApi,
  withQueryClient,
} from '../testing/auth-api';
import { cartWith } from '../testing/cart-fixtures';
import {
  orderSummary,
  orderView,
  reviewOf,
} from '../testing/checkout-fixtures';
import { App } from './app';

// covers checkout-order-history AC2, AC10, AC11, T7, T8: the routes behind login

function Location() {
  const { pathname, search } = useLocation();
  return <output aria-label="כתובת">{pathname + search}</output>;
}

const adult = { 'GET /api/age-declaration': ok({ age: 'adult' }) };

function renderApp(url: string, routes: Record<string, ApiReply>) {
  const api = stubAuthApi({ ...adult, ...routes });
  const Wrapper = withQueryClient(createTestQueryClient());
  render(
    <Wrapper>
      <MemoryRouter initialEntries={[url]}>
        <App />
        <Location />
      </MemoryRouter>
    </Wrapper>,
  );
  return api;
}

describe('the account routes', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it('sends a guest at checkout to login, to come back', async () => {
    renderApp('/checkout', {
      'POST /api/auth/refresh': authFailure(401, 'UNAUTHENTICATED'),
      'GET /api/cart': ok(cartWith()),
    });
    expect(await screen.findByLabelText('אימייל')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'כתובת' })).toHaveTextContent(
      '/login?returnTo=%2Fcheckout',
    );
  });

  it('opens checkout for a customer with the review', async () => {
    renderApp('/checkout', {
      'POST /api/auth/refresh': signedIn(),
      'GET /api/cart': ok(cartWith()),
      'POST /api/checkout/validate': ok(reviewOf()),
    });
    expect(
      await screen.findByRole('heading', { name: 'סקירת ההזמנה' }),
    ).toBeInTheDocument();
  });

  it('sends a guest at my orders to login', async () => {
    renderApp('/orders', {
      'POST /api/auth/refresh': authFailure(401, 'UNAUTHENTICATED'),
    });
    expect(await screen.findByLabelText('אימייל')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'כתובת' })).toHaveTextContent(
      '/login?returnTo=%2Forders',
    );
  });

  it('shows a customer their orders', async () => {
    renderApp('/orders', {
      'POST /api/auth/refresh': signedIn(),
      'GET /api/cart': ok(cartWith()),
      'GET /api/orders?page=1&limit=10': ok({
        data: [orderSummary()],
        meta: { page: 1, limit: 10, total: 1 },
      }),
    });
    expect(
      await screen.findByRole('link', { name: /MX-1042/ }),
    ).toBeInTheDocument();
  });

  it('shows a customer one order', async () => {
    renderApp('/orders/MX-1042', {
      'POST /api/auth/refresh': signedIn(),
      'GET /api/cart': ok(cartWith()),
      'GET /api/orders/MX-1042': ok(orderView()),
    });
    expect(
      await screen.findByRole('heading', { name: 'הזמנה MX-1042' }),
    ).toBeInTheDocument();
  });
});
