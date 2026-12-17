import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  endSession,
  getAccessToken,
  onSessionEnded,
  setAccessToken,
} from '../../lib/access-token';
import {
  authFailure,
  createTestQueryClient,
  DANA,
  ok,
  signedIn,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { cartKeys } from '../cart/query-keys';
import { catalogKeys } from '../catalog/query-keys';
import { AuthBootstrap } from './auth-bootstrap';
import { useLogin, useLogout, useLogoutAll, useMe, useRegister } from './hooks';
import { authKeys } from './query-keys';

// covers auth-age-gate AC3, AC7, AC9, T8

function setup() {
  const client = createTestQueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  return { client, invalidate, wrapper: withQueryClient(client) };
}

describe('auth hooks', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  describe('useMe', () => {
    it('restores the login from the refresh cookie when there is no token yet', async () => {
      const api = stubAuthApi({ 'POST /api/auth/refresh': signedIn() });
      const { wrapper } = setup();

      const { result } = renderHook(() => useMe(), { wrapper });

      await waitFor(() => expect(result.current.data).toEqual(DANA));
      expect(getAccessToken()).toBe('jwt-1');
      expect(api.callsTo('GET /api/auth/me')).toHaveLength(0);
    });

    // covers AC3, AC9 (browser QA 2026-11-29): a guest's refresh is 204, not an error
    it('is null for a guest (refresh answers 204), without an error or an ended session', async () => {
      const api = stubAuthApi({ 'POST /api/auth/refresh': { status: 204 } });
      const ended = vi.fn();
      const stop = onSessionEnded(ended);
      const { wrapper } = setup();

      const { result } = renderHook(() => useMe(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      stop();
      expect(result.current.data).toBeNull();
      expect(result.current.error).toBeNull();
      expect(getAccessToken()).toBeNull();
      expect(ended).not.toHaveBeenCalled();
      expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
      expect(api.callsTo('GET /api/auth/me')).toHaveLength(0);
    });

    it('is null when refresh answers 401 (a refused cookie), without retrying the refresh', async () => {
      const api = stubAuthApi({
        'POST /api/auth/refresh': authFailure(401, 'UNAUTHENTICATED'),
      });
      const { wrapper } = setup();

      const { result } = renderHook(() => useMe(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBeNull();
      expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
    });

    it('asks /me when a token is already in memory', async () => {
      setAccessToken('jwt-1');
      stubAuthApi({ 'GET /api/auth/me': ok(DANA) });
      const { wrapper } = setup();

      const { result } = renderHook(() => useMe(), { wrapper });

      await waitFor(() => expect(result.current.data).toEqual(DANA));
    });

    it('fails, without retrying, when sign-in is unavailable', async () => {
      const api = stubAuthApi({
        'POST /api/auth/refresh': authFailure(503, 'AUTH_UNAVAILABLE'),
      });
      const { client, wrapper } = setup();
      client.setDefaultOptions({ queries: { retry: 3 } });

      const { result } = renderHook(() => useMe(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
    });
  });

  it('useLogin keeps the token in memory and the user in the cache, and leaves the catalog cache alone', async () => {
    const api = stubAuthApi({ 'POST /api/auth/login': signedIn() });
    const { client, invalidate, wrapper } = setup();

    const { result } = renderHook(() => useLogin(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        email: 'dana@example.com',
        password: 'secret12',
      }),
    );

    expect(api.sent('POST /api/auth/login')).toEqual([
      { email: 'dana@example.com', password: 'secret12' },
    ]);
    expect(getAccessToken()).toBe('jwt-1');
    expect(client.getQueryData(authKeys.me())).toEqual(DANA);
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: catalogKeys.all });
  });

  // covers persistent-cart AC7, AC9, T12: the server joins the guest cart at
  // login, so the cached guest cart is stale
  it.each([
    ['useLogin', useLogin, 'POST /api/auth/login'],
    ['useRegister', useRegister, 'POST /api/auth/register'],
  ] as const)('%s refetches the cart', async (_, useHook, route) => {
    stubAuthApi({ [route]: signedIn() });
    const { invalidate, wrapper } = setup();

    const { result } = renderHook(() => useHook(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        firstName: 'דנה',
        lastName: 'לוי',
        email: 'dana@example.com',
        password: 'secret12',
        confirmPassword: 'secret12',
      }),
    );

    expect(invalidate).toHaveBeenCalledWith({ queryKey: cartKeys.all });
  });

  it.each([
    ['useLogout', useLogout, 'POST /api/auth/logout'],
    ['useLogoutAll', useLogoutAll, 'POST /api/auth/logout-all'],
  ] as const)(
    '%s refetches the cart (a guest has their own)',
    async (_, useHook, route) => {
      setAccessToken('jwt-1');
      stubAuthApi({ [route]: { status: 204 } });
      const { invalidate, wrapper } = setup();

      const { result } = renderHook(() => useHook(), { wrapper });
      await act(() => result.current.mutateAsync());

      expect(invalidate).toHaveBeenCalledWith({ queryKey: cartKeys.all });
    },
  );

  it('useRegister logs the new customer in at once', async () => {
    stubAuthApi({ 'POST /api/auth/register': { status: 201, ...signedIn() } });
    const { client, wrapper } = setup();

    const { result } = renderHook(() => useRegister(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        firstName: 'דנה',
        lastName: 'לוי',
        email: 'dana@example.com',
        password: 'secret12',
        confirmPassword: 'secret12',
      }),
    );

    expect(getAccessToken()).toBe('jwt-1');
    expect(client.getQueryData(authKeys.me())).toEqual(DANA);
  });

  it.each([
    ['useLogout', useLogout, 'POST /api/auth/logout'],
    ['useLogoutAll', useLogoutAll, 'POST /api/auth/logout-all'],
  ] as const)(
    '%s posts with the token, then forgets it and the user',
    async (_, useHook, route) => {
      setAccessToken('jwt-1');
      const api = stubAuthApi({ [route]: { status: 204 } });
      const { client, wrapper } = setup();
      client.setQueryData(authKeys.me(), DANA);

      const { result } = renderHook(() => useHook(), { wrapper });
      await act(() => result.current.mutateAsync());

      const [, init] = api.callsTo(route)[0] ?? [];
      expect(new Headers(init?.headers).get('Authorization')).toBe(
        'Bearer jwt-1',
      );
      // An empty POST has no body, and the API refuses it as not JSON
      expect(init?.body).toBe('{}');
      expect(getAccessToken()).toBeNull();
      expect(client.getQueryData(authKeys.me())).toBeNull();
    },
  );

  // covers T12 (security review): a failed logout must not look like one
  // that worked while the session lives on
  it.each([
    ['useLogout', useLogout, 'POST /api/auth/logout'],
    ['useLogoutAll', useLogoutAll, 'POST /api/auth/logout-all'],
  ] as const)(
    '%s keeps the customer signed in and reports the error when the server fails',
    async (_, useHook, route) => {
      setAccessToken('jwt-1');
      stubAuthApi({ [route]: authFailure(503, 'AUTH_UNAVAILABLE') });
      const { client, wrapper } = setup();
      client.setQueryData(authKeys.me(), DANA);

      const { result } = renderHook(() => useHook(), { wrapper });
      await act(() => result.current.mutateAsync().catch(() => undefined));

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(getAccessToken()).toBe('jwt-1');
      expect(client.getQueryData(authKeys.me())).toEqual(DANA);
    },
  );
});

describe('AuthBootstrap', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it('restores the login once on load and renders the app right away', async () => {
    const api = stubAuthApi({ 'POST /api/auth/refresh': signedIn() });
    const { client, wrapper: Wrapper } = setup();

    render(
      <Wrapper>
        <AuthBootstrap>
          <p>האפליקציה</p>
        </AuthBootstrap>
      </Wrapper>,
    );

    expect(screen.getByText('האפליקציה')).toBeInTheDocument();
    await waitFor(() =>
      expect(client.getQueryData(authKeys.me())).toEqual(DANA),
    );
    expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
  });

  it('clears the cached user when the session ends', async () => {
    stubAuthApi({ 'POST /api/auth/refresh': signedIn() });
    const { client, wrapper: Wrapper } = setup();
    render(
      <Wrapper>
        <AuthBootstrap>
          <p>האפליקציה</p>
        </AuthBootstrap>
      </Wrapper>,
    );
    await waitFor(() =>
      expect(client.getQueryData(authKeys.me())).toEqual(DANA),
    );

    act(() => endSession());

    expect(client.getQueryData(authKeys.me())).toBeNull();
  });

  // covers persistent-cart AC9, T12: the customer's cart is no longer this browser's
  it('refetches the cart when the session ends', async () => {
    stubAuthApi({ 'POST /api/auth/refresh': signedIn() });
    const { client, invalidate, wrapper: Wrapper } = setup();
    render(
      <Wrapper>
        <AuthBootstrap>
          <p>האפליקציה</p>
        </AuthBootstrap>
      </Wrapper>,
    );
    await waitFor(() =>
      expect(client.getQueryData(authKeys.me())).toEqual(DANA),
    );

    act(() => endSession());

    expect(invalidate).toHaveBeenCalledWith({ queryKey: cartKeys.all });
  });
});
