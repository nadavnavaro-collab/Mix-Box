import type { AuthResponse } from '@mixbox/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccessToken, onSessionEnded, setAccessToken } from './access-token';
import { ApiError, getJson, postJson, refreshAccessToken } from './api-client';

// covers auth-age-gate AC3, AC9, T8: the Bearer header and the silent refresh

type Reply = { status: number; body?: unknown };

const json = ({ status, body }: Reply) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () =>
      body === undefined
        ? Promise.reject(new SyntaxError('no body'))
        : Promise.resolve(body),
  });

const expired: Reply = {
  status: 401,
  body: { statusCode: 401, code: 'TOKEN_EXPIRED', message: 'expired' },
};
const unauthenticated: Reply = {
  status: 401,
  body: { statusCode: 401, code: 'UNAUTHENTICATED', message: 'no' },
};
const session = (accessToken: string): Reply => ({
  status: 200,
  body: {
    accessToken,
    user: {
      id: 'u1',
      firstName: 'דנה',
      lastName: 'לוי',
      email: 'dana@example.com',
      role: 'CUSTOMER',
    },
  } satisfies AuthResponse,
});

/** Routes each call: `/api/auth/refresh` to `refresh`, anything else to `other` in order. */
function stubApi(other: Reply[], refresh: Reply[] = []) {
  const fetchMock = vi.fn((url: string) => {
    const queue = url === '/api/auth/refresh' ? refresh : other;
    const next = queue.shift();
    if (!next) throw new Error(`unexpected call to ${url}`);
    return json(next);
  });
  vi.stubGlobal('fetch', fetchMock);
  const calls = (path: string) =>
    fetchMock.mock.calls.filter(([url]) => url === path);
  const authHeader = (index: number) =>
    new Headers(
      (fetchMock.mock.calls[index]?.[1] as RequestInit | undefined)?.headers,
    ).get('Authorization');
  return { fetchMock, calls, authHeader };
}

describe('the API client and the access token', () => {
  const ended = vi.fn();
  let stop: () => void;

  beforeEach(() => {
    stop = onSessionEnded(ended);
  });
  afterEach(() => {
    stop();
    ended.mockReset();
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it('sends the Bearer header and cookies when logged in', async () => {
    setAccessToken('jwt-1');
    const { fetchMock, authHeader } = stubApi([
      { status: 200, body: { a: 1 } },
    ]);

    await expect(getJson('/auth/me')).resolves.toEqual({ a: 1 });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    );
    expect(authHeader(0)).toBe('Bearer jwt-1');
  });

  it('sends no Authorization header for a guest', async () => {
    const { authHeader } = stubApi([{ status: 200, body: {} }]);
    await getJson('/products');
    expect(authHeader(0)).toBeNull();
  });

  it('on TOKEN_EXPIRED refreshes once and repeats the request with the new token', async () => {
    setAccessToken('old');
    const { calls, authHeader } = stubApi(
      [expired, { status: 200, body: { ok: true } }],
      [session('new')],
    );

    await expect(getJson('/auth/me')).resolves.toEqual({ ok: true });

    expect(calls('/api/auth/refresh')).toHaveLength(1);
    expect(authHeader(0)).toBe('Bearer old');
    expect(authHeader(2)).toBe('Bearer new');
    expect(getAccessToken()).toBe('new');
    expect(ended).not.toHaveBeenCalled();
  });

  // covers checkout-order-history AC2, T7 (S22): a token that expires mid-payment keeps the attempt's key
  it('repeats a POST after the refresh with the same extra headers', async () => {
    setAccessToken('old');
    const { fetchMock, authHeader } = stubApi(
      [expired, { status: 201, body: { orderNumber: 'MX-1001' } }],
      [session('new')],
    );

    await postJson(
      '/orders',
      { phone: '0501234567' },
      {
        headers: { 'Idempotency-Key': 'key-1' },
      },
    );

    const keyOf = (index: number) =>
      new Headers(
        (fetchMock.mock.calls[index]?.[1] as RequestInit | undefined)?.headers,
      ).get('Idempotency-Key');
    expect(keyOf(0)).toBe('key-1');
    expect(keyOf(2)).toBe('key-1');
    expect(authHeader(2)).toBe('Bearer new');
  });

  it('sends refresh as JSON with cookies, the only way the API accepts it', async () => {
    const { fetchMock } = stubApi([], [session('new')]);
    await refreshAccessToken();
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(new Headers(init.headers).get('Content-Type')).toBe(
      'application/json',
    );
    expect(init.body).toBe('{}');
  });

  it('shares one refresh between every request waiting on it', async () => {
    setAccessToken('old');
    const { calls } = stubApi(
      [expired, expired, { status: 200, body: 1 }, { status: 200, body: 2 }],
      [session('new')],
    );

    await expect(Promise.all([getJson('/a'), getJson('/b')])).resolves.toEqual([
      1, 2,
    ]);
    expect(calls('/api/auth/refresh')).toHaveLength(1);
  });

  it('retries only once: a second 401 ends the session', async () => {
    setAccessToken('old');
    stubApi([expired, expired], [session('new')]);

    const error = await getJson('/auth/me').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(getAccessToken()).toBeNull();
    expect(ended).toHaveBeenCalled();
  });

  it('never retries a failed refresh, and ends the session', async () => {
    setAccessToken('old');
    const { calls } = stubApi([expired], [unauthenticated]);

    const error = await getJson('/auth/me').catch((e: unknown) => e);

    expect((error as ApiError).status).toBe(401);
    expect(calls('/api/auth/refresh')).toHaveLength(1);
    expect(getAccessToken()).toBeNull();
    expect(ended).toHaveBeenCalled();
  });

  it('ends the session on any other 401 without refreshing', async () => {
    setAccessToken('jwt-1');
    const { calls } = stubApi([unauthenticated]);

    const error = await getJson('/auth/me').catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(calls('/api/auth/refresh')).toHaveLength(0);
    expect(getAccessToken()).toBeNull();
    expect(ended).toHaveBeenCalledOnce();
  });

  it('does not refresh again when another request already replaced the token', async () => {
    setAccessToken('old');
    let release: (reply: Reply) => void = () => undefined;
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      const auth = new Headers(init?.headers).get('Authorization');
      if (url === '/api/auth/refresh') return json(session('new'));
      if (auth === 'Bearer new') return json({ status: 200, body: 'ok' });
      // the slow request was sent with the old token and comes back after the refresh
      return new Promise((resolve) => {
        release = (reply) => resolve(json(reply));
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const slow = getJson('/slow');
    await refreshAccessToken();
    release(expired);

    await expect(slow).resolves.toBe('ok');
    expect(
      fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh'),
    ).toHaveLength(1);
  });

  it('reads the error code from the body', async () => {
    stubApi([
      {
        status: 409,
        body: { statusCode: 409, code: 'EMAIL_TAKEN', message: 'x' },
      },
    ]);
    const error = await postJson('/auth/register', {}).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 409, code: 'EMAIL_TAKEN' });
  });

  it('answers undefined for 204 No Content', async () => {
    setAccessToken('jwt-1');
    stubApi([{ status: 204 }]);
    await expect(postJson('/auth/logout')).resolves.toBeUndefined();
  });

  it('refreshAccessToken stores the new token and returns the session', async () => {
    stubApi([], [session('fresh')]);
    await expect(refreshAccessToken()).resolves.toMatchObject({
      accessToken: 'fresh',
      user: { firstName: 'דנה' },
    });
    expect(getAccessToken()).toBe('fresh');
  });

  // covers AC3, AC9: a guest's page load is "no session", not an error (browser QA 2026-11-29)
  describe('a refresh answered 204 (no cookie: a guest)', () => {
    const noSession: Reply = { status: 204 };

    it('resolves null without throwing, reading a body or ending a session', async () => {
      stubApi([], [noSession]);
      await expect(refreshAccessToken()).resolves.toBeNull();
      expect(getAccessToken()).toBeNull();
      expect(ended).not.toHaveBeenCalled();
    });

    it('on TOKEN_EXPIRED (the cookie is gone) ends the session with a 401 and does not repeat the request', async () => {
      setAccessToken('old');
      const { calls } = stubApi([expired], [noSession]);

      const error = await getJson('/auth/me').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
      expect(calls('/api/auth/me')).toHaveLength(1);
      expect(calls('/api/auth/refresh')).toHaveLength(1);
      expect(getAccessToken()).toBeNull();
      expect(ended).toHaveBeenCalledOnce();
    });
  });
});
