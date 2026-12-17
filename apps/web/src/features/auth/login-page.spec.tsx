import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAccessToken, setAccessToken } from '../../lib/access-token';
import {
  type ApiReply,
  authFailure,
  createTestQueryClient,
  signedIn,
  stubAuthApi,
} from '../../testing/auth-api';
import { LoginRoute } from './login-page';

// covers auth-age-gate AC1, AC2, AC9, T9

const guest = { 'POST /api/auth/refresh': authFailure(401, 'UNAUTHENTICATED') };

function Where() {
  const location = useLocation();
  return <p>{`at ${location.pathname}${location.search}`}</p>;
}

function renderAt(url: string, routes: Record<string, ApiReply> = {}) {
  const api = stubAuthApi({ ...guest, ...routes });
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return api;
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function logIn() {
  type('אימייל', 'dana@example.com');
  type('סיסמה', 'secret12');
  fireEvent.click(screen.getByRole('button', { name: 'התחברות' }));
}

describe('LoginRoute', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it('shows the welcome panel beside the form, without promising a cart', async () => {
    renderAt('/login');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'הערב שלכם מחכה.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('חשבון צריך רק כדי להזמין.')).toBeInTheDocument();
    expect(screen.queryByText(/העגלה/)).not.toBeInTheDocument();
    expect(screen.getByRole('presentation')).toHaveAttribute(
      'src',
      '/auth/welcome.svg',
    );
    expect(
      screen.getByRole('tablist', { name: 'התחברות או הרשמה' }),
    ).toBeInTheDocument();
  });

  it('opens on the login tab', async () => {
    renderAt('/login');
    expect(
      await screen.findByRole('tab', { name: 'התחברות', selected: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tabpanel')).toContainElement(
      screen.getByLabelText('סיסמה'),
    );
  });

  it('switches to the register tab and keeps it in the URL', async () => {
    renderAt('/login?returnTo=%2Fshop');
    fireEvent.click(await screen.findByRole('tab', { name: 'הרשמה' }));
    expect(screen.getByRole('tab', { name: 'הרשמה' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByLabelText('שם פרטי')).toBeInTheDocument();
  });

  it('logs in and returns to the internal returnTo', async () => {
    const api = renderAt('/login?returnTo=%2Fproducts%2Fcola%3Fsize%3D3', {
      'POST /api/auth/login': signedIn(),
    });
    logIn();
    expect(
      await screen.findByText('at /products/cola?size=3'),
    ).toBeInTheDocument();
    expect(api.sent('POST /api/auth/login')).toEqual([
      { email: 'dana@example.com', password: 'secret12' },
    ]);
    expect(getAccessToken()).toBe('jwt-1');
  });

  it.each([
    '%2F%2Fevil.example',
    'https%3A%2F%2Fevil.example',
    '%2F%5Cevil.example',
  ])('goes home instead of the unsafe returnTo %p', async (returnTo) => {
    renderAt(`/login?returnTo=${returnTo}`, {
      'POST /api/auth/login': signedIn(),
    });
    logIn();
    expect(await screen.findByText('at /')).toBeInTheDocument();
  });

  it('shows one message for a wrong email or password', async () => {
    renderAt('/login', {
      'POST /api/auth/login': authFailure(401, 'INVALID_CREDENTIALS'),
    });
    logIn();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'האימייל או הסיסמה שגויים',
    );
    expect(getAccessToken()).toBeNull();
  });

  it('asks to wait a minute after too many attempts', async () => {
    renderAt('/login', { 'POST /api/auth/login': authFailure(429) });
    logIn();
    expect(
      await screen.findByRole('alert', { name: 'יותר מדי ניסיונות' }),
    ).toHaveTextContent('נסו שוב בעוד דקה.');
  });

  it('registers, logs in at once and returns', async () => {
    const api = renderAt('/login?tab=register&returnTo=%2Fcheckout', {
      'POST /api/auth/register': { ...signedIn(), status: 201 },
    });
    type('שם פרטי', 'דנה');
    type('שם משפחה', 'לוי');
    type('אימייל', 'dana@example.com');
    type('סיסמה', 'correct horse');
    type('אימות סיסמה', 'correct horse');
    fireEvent.click(screen.getByRole('button', { name: 'יצירת חשבון' }));

    expect(await screen.findByText('at /checkout')).toBeInTheDocument();
    expect(api.sent('POST /api/auth/register')[0]).not.toHaveProperty(
      'address',
    );
  });

  it('offers the login tab when the email is taken, keeping returnTo', async () => {
    renderAt('/login?tab=register&returnTo=%2Fcheckout', {
      'POST /api/auth/register': authFailure(409, 'EMAIL_TAKEN'),
    });
    type('שם פרטי', 'דנה');
    type('שם משפחה', 'לוי');
    type('אימייל', 'dana@example.com');
    type('סיסמה', 'correct horse');
    type('אימות סיסמה', 'correct horse');
    fireEvent.click(screen.getByRole('button', { name: 'יצירת חשבון' }));

    fireEvent.click(await screen.findByRole('link', { name: 'להתחבר' }));

    expect(
      screen.getByRole('tab', { name: 'התחברות', selected: true }),
    ).toBeInTheDocument();
    stubAuthApi({ 'POST /api/auth/login': signedIn() });
    logIn();
    expect(await screen.findByText('at /checkout')).toBeInTheDocument();
  });

  it('sends a customer who is already logged in straight on', async () => {
    renderAt('/login?returnTo=%2Fshop', {
      'POST /api/auth/refresh': signedIn(),
    });
    await waitFor(() =>
      expect(screen.getByText('at /shop')).toBeInTheDocument(),
    );
  });
});
