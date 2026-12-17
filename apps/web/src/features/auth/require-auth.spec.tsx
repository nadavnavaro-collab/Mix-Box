import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../lib/access-token';
import {
  type ApiReply,
  authFailure,
  createTestQueryClient,
  ok,
  signedIn,
  stubAuthApi,
} from '../../testing/auth-api';
import { AccountNav } from './account-nav';
import { LoginRoute } from './login-page';
import { RequireAuth } from './require-auth';

// covers auth-age-gate AC9, T10: RequireAuth, the header, and the returnTo round trip

const guest = { 'POST /api/auth/refresh': authFailure(401, 'UNAUTHENTICATED') };

function Where() {
  const { pathname, search } = useLocation();
  return <p>{`at ${pathname}${search}`}</p>;
}

function renderApp(url: string, routes: Record<string, ApiReply>) {
  const api = stubAuthApi(routes);
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <AccountNav />
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route element={<RequireAuth />}>
            <Route path="/checkout" element={<h1>תשלום</h1>} />
          </Route>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return api;
}

describe('RequireAuth', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it('waits while the login is restored', async () => {
    let answer: (reply: ApiReply) => void = () => undefined;
    renderApp('/checkout', {
      'POST /api/auth/refresh': () =>
        new Promise<ApiReply>((resolve) => {
          answer = resolve;
        }),
    });
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'תשלום' }),
    ).not.toBeInTheDocument();

    // The shared refresh must settle, or the next test would wait on it
    answer(signedIn());
    expect(
      await screen.findByRole('heading', { name: 'תשלום' }),
    ).toBeInTheDocument();
  });

  it('shows the page to a customer', async () => {
    renderApp('/checkout', { 'POST /api/auth/refresh': signedIn() });
    expect(
      await screen.findByRole('heading', { name: 'תשלום' }),
    ).toBeInTheDocument();
  });

  // covers checkout-order-history AC2, AC11, T7: the page gets whose it is
  it('hands the signed-in customer to a render function', async () => {
    stubAuthApi({ 'POST /api/auth/refresh': signedIn() });
    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter initialEntries={['/orders']}>
          <Routes>
            <Route
              path="/orders"
              element={
                <RequireAuth>
                  {(user) => <h1>{`ההזמנות של ${user.id}`}</h1>}
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole('heading', { name: 'ההזמנות של u1' }),
    ).toBeInTheDocument();
  });

  it('sends a guest to login and back after logging in', async () => {
    renderApp('/checkout?step=2', {
      ...guest,
      'POST /api/auth/login': signedIn(),
    });

    const email = await screen.findByLabelText('אימייל');
    fireEvent.change(email, { target: { value: 'dana@example.com' } });
    fireEvent.change(screen.getByLabelText('סיסמה'), {
      target: { value: 'secret12' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'התחברות' }));

    expect(
      await screen.findByRole('heading', { name: 'תשלום' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'שלום, דנה' }),
    ).toBeInTheDocument();
  });

  it('puts the protected path in returnTo', async () => {
    renderApp('/checkout?step=2', guest);
    // The header's login link keeps the page the guest is on
    await screen.findByLabelText('אימייל');
    expect(screen.getByRole('link', { name: 'התחברות' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fcheckout%3Fstep%3D2',
    );
  });

  it('sends the customer to login when the session ends on a protected page', async () => {
    setAccessToken('jwt-1');
    renderApp('/checkout', {
      'GET /api/auth/me': ok({
        id: 'u1',
        firstName: 'דנה',
        lastName: 'לוי',
        email: 'dana@example.com',
        role: 'CUSTOMER',
      }),
      'POST /api/auth/logout': { status: 204 },
    });
    await screen.findByRole('heading', { name: 'תשלום' });

    fireEvent.click(screen.getByRole('button', { name: 'שלום, דנה' }));
    fireEvent.click(screen.getByRole('button', { name: 'התנתקות' }));

    expect(await screen.findByLabelText('אימייל')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'תשלום' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'התחברות' })).toBeInTheDocument();
  });
});

describe('AccountNav', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it.each([
    ['התנתקות', 'POST /api/auth/logout'],
    ['התנתקות מכל המכשירים', 'POST /api/auth/logout-all'],
  ])('"%s" calls %s and shows the login link again', async (button, route) => {
    const api = renderApp('/shop', {
      'POST /api/auth/refresh': signedIn(),
      [route]: { status: 204 },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'שלום, דנה' }));
    fireEvent.click(screen.getByRole('button', { name: button }));

    expect(
      await screen.findByRole('link', { name: 'התחברות' }),
    ).toBeInTheDocument();
    expect(api.callsTo(route)).toHaveLength(1);
    expect(screen.queryByText('שלום, דנה')).not.toBeInTheDocument();
  });

  // covers T12 (security review)
  it.each([
    ['התנתקות', 'POST /api/auth/logout'],
    ['התנתקות מכל המכשירים', 'POST /api/auth/logout-all'],
  ])(
    'keeps the customer signed in and says so when "%s" fails',
    async (button, route) => {
      renderApp('/shop', {
        'POST /api/auth/refresh': signedIn(),
        [route]: authFailure(503, 'AUTH_UNAVAILABLE'),
      });

      fireEvent.click(await screen.findByRole('button', { name: 'שלום, דנה' }));
      fireEvent.click(screen.getByRole('button', { name: button }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'ההתנתקות לא הצליחה. נסו שוב.',
      );
      expect(
        screen.getByRole('button', { name: 'שלום, דנה' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'התחברות' }),
      ).not.toBeInTheDocument();
    },
  );
});
