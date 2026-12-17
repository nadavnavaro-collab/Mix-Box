import { AuthErrorCode } from '@mixbox/contracts';
import { HttpException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation';
import { createClient } from '@supabase/supabase-js';
import { SupabaseAuthProvider } from './supabase-auth.provider';

jest.mock('@supabase/supabase-js', () => {
  const actual = jest.requireActual('@supabase/supabase-js');
  return { ...actual, createClient: jest.fn(actual.createClient) };
});

/**
 * The adapter against a mocked `fetch`: which Supabase endpoint each call
 * reaches, with which key, and how every Supabase answer maps to our codes.
 * Covers auth-age-gate AC1, AC2, AC3, AC8, T2.
 */
const URL_BASE = 'https://project.supabase.co';
const PUBLISHABLE = 'test-publishable-key';
const SECRET = 'test-secret-key';
const SUPABASE_ID = '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f';

const config = {
  get: (key: keyof Env) =>
    ({
      SUPABASE_URL: URL_BASE,
      SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE,
      SUPABASE_SECRET_KEY: SECRET,
    })[key as string],
} as unknown as ConfigService<Env, true>;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'x-supabase-api-version': '2024-01-01',
    },
  });
const empty = (status: number) => new Response(null, { status });

const session = (n = 1) => ({
  access_token: `access-${n}`,
  token_type: 'bearer',
  expires_in: 900,
  expires_at: Math.floor(Date.now() / 1000) + 900,
  refresh_token: `refresh-${n}`,
  user: { id: SUPABASE_ID, aud: 'authenticated', email: 'dana@example.com' },
});
const apiError = (status: number, code: string) =>
  json(status, { code, message: `supabase says ${code}` });

let fetchMock: jest.SpyInstance;
let logged: string[];

beforeEach(() => {
  fetchMock = jest.spyOn(globalThis, 'fetch');
  logged = [];
  for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
    jest
      .spyOn(Logger.prototype, level)
      .mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
  }
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.mocked(createClient).mockClear();
});

const provider = () => new SupabaseAuthProvider(config);

/** The single request Supabase received (method, URL, headers, body). */
function requestAt(index = 0) {
  const [input, init] = fetchMock.mock.calls[index] as [
    string | URL | Request,
    RequestInit | undefined,
  ];
  const url = typeof input === 'string' ? input : input.toString();
  const headers = new Headers(init?.headers);
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  return { url, method: init?.method, headers, body };
}

async function codeOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  const http = error as HttpException;
  return {
    status: http.getStatus(),
    code: (http.getResponse() as { code?: string }).code,
  };
}

describe('SupabaseAuthProvider', () => {
  describe('signUp', () => {
    it('signs up with the publishable key and returns the session', async () => {
      fetchMock.mockResolvedValueOnce(json(200, session()));

      await expect(
        provider().signUp('dana@example.com', 'correct horse'),
      ).resolves.toEqual({
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        supabaseUserId: SUPABASE_ID,
      });
      const req = requestAt();
      expect(req.method).toBe('POST');
      expect(req.url).toBe(`${URL_BASE}/auth/v1/signup`);
      expect(req.headers.get('apikey')).toBe(PUBLISHABLE);
      expect(req.body).toMatchObject({
        email: 'dana@example.com',
        password: 'correct horse',
      });
    });

    it.each(['user_already_exists', 'email_exists'])(
      'maps %s to 409 EMAIL_TAKEN',
      async (code) => {
        fetchMock.mockResolvedValueOnce(apiError(422, code));
        expect(
          await codeOf(provider().signUp('dana@example.com', 'pw-pw-pw-pw')),
        ).toEqual({ status: 409, code: AuthErrorCode.EMAIL_TAKEN });
      },
    );

    it('maps a refused password or email to a plain 400, without the provider message', async () => {
      fetchMock.mockResolvedValueOnce(apiError(422, 'weak_password'));
      const error = await provider()
        .signUp('dana@example.com', 'pw-pw-pw-pw')
        .catch((e: HttpException) => e);
      expect((error as HttpException).getStatus()).toBe(400);
      expect(
        JSON.stringify((error as HttpException).getResponse()),
      ).not.toMatch(/supabase says/);
    });

    // Confirm email must be off (spec "Supabase setup"). If it is on, no
    // session comes back; the user in the answer may be an identity that
    // already existed (Supabase hides that), so nothing is deleted.
    // covers T12 (security review)
    it('answers 503 and deletes nothing when Supabase returns no session', async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, { id: SUPABASE_ID, aud: 'authenticated' }),
      );

      expect(
        await codeOf(provider().signUp('dana@example.com', 'pw-pw-pw-pw')),
      ).toEqual({ status: 503, code: AuthErrorCode.AUTH_UNAVAILABLE });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(logged.join('\n')).toMatch(/signUp returned no session/);
      expect(logged.join('\n')).not.toMatch(/dana|example\.com|pw-pw/);
      expect(logged.join('\n')).not.toContain(SUPABASE_ID);
    });
  });

  describe('signIn', () => {
    it('signs in with the password grant and the publishable key', async () => {
      fetchMock.mockResolvedValueOnce(json(200, session(2)));

      await expect(
        provider().signIn('dana@example.com', 'correct horse'),
      ).resolves.toEqual({
        accessToken: 'access-2',
        refreshToken: 'refresh-2',
        supabaseUserId: SUPABASE_ID,
      });
      const req = requestAt();
      expect(req.url).toBe(`${URL_BASE}/auth/v1/token?grant_type=password`);
      expect(req.headers.get('apikey')).toBe(PUBLISHABLE);
    });

    // covers AC2: unknown email and wrong password look the same
    it.each([
      [400, 'invalid_credentials'],
      [400, 'email_not_confirmed'],
      [400, 'user_banned'],
      [422, 'validation_failed'],
    ])('maps %i %s to 401 INVALID_CREDENTIALS', async (status, code) => {
      fetchMock.mockResolvedValueOnce(apiError(status, code));
      expect(
        await codeOf(provider().signIn('dana@example.com', 'wrong')),
      ).toEqual({ status: 401, code: AuthErrorCode.INVALID_CREDENTIALS });
    });

    it('maps Supabase rate limiting to 429', async () => {
      fetchMock.mockResolvedValueOnce(apiError(429, 'over_request_rate_limit'));
      const error = await provider()
        .signIn('dana@example.com', 'pw')
        .catch((e: HttpException) => e);
      expect((error as HttpException).getStatus()).toBe(429);
    });
  });

  // covers AC2 / Security decisions: Supabase unavailable is a 503
  describe('when Supabase is unreachable or failing', () => {
    it.each<[string, () => Promise<Response>]>([
      [
        'a network failure',
        () => Promise.reject(new TypeError('fetch failed')),
      ],
      ['a 500', () => Promise.resolve(apiError(500, 'unexpected_failure'))],
      ['a 503 without JSON', () => Promise.resolve(empty(503))],
    ])('signIn answers 503 AUTH_UNAVAILABLE on %s', async (_, answer) => {
      fetchMock.mockImplementation(answer);
      expect(await codeOf(provider().signIn('dana@example.com', 'pw'))).toEqual(
        { status: 503, code: AuthErrorCode.AUTH_UNAVAILABLE },
      );
    });

    it('signUp answers 503 on a network failure', async () => {
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));
      expect(
        await codeOf(provider().signUp('dana@example.com', 'pw-pw-pw-pw')),
      ).toEqual({ status: 503, code: AuthErrorCode.AUTH_UNAVAILABLE });
    });
  });

  describe('refresh', () => {
    it('trades the refresh token for a new pair', async () => {
      fetchMock.mockResolvedValueOnce(json(200, session(3)));

      await expect(provider().refresh('refresh-old')).resolves.toEqual({
        accessToken: 'access-3',
        refreshToken: 'refresh-3',
        supabaseUserId: SUPABASE_ID,
      });
      const req = requestAt();
      expect(req.url).toBe(
        `${URL_BASE}/auth/v1/token?grant_type=refresh_token`,
      );
      expect(req.headers.get('apikey')).toBe(PUBLISHABLE);
      expect(req.body).toEqual({ refresh_token: 'refresh-old' });
    });

    // covers AC3: a token Supabase refuses is a 401
    it.each([
      'refresh_token_not_found',
      'refresh_token_already_used',
      'session_expired',
      'session_not_found',
    ])('maps %s to 401 UNAUTHENTICATED', async (code) => {
      fetchMock.mockResolvedValueOnce(apiError(400, code));
      expect(await codeOf(provider().refresh('refresh-old'))).toEqual({
        status: 401,
        code: AuthErrorCode.UNAUTHENTICATED,
      });
    });

    // supabase-js retries a failing refresh with a backoff for up to ~30 s
    it('answers 503 once Supabase keeps failing', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
      try {
        fetchMock.mockImplementation(() =>
          Promise.resolve(apiError(500, 'unexpected_failure')),
        );
        const result = codeOf(provider().refresh('refresh-old'));
        await jest.advanceTimersByTimeAsync(60_000);
        expect(await result).toEqual({
          status: 503,
          code: AuthErrorCode.AUTH_UNAVAILABLE,
        });
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('signOut', () => {
    it.each(['local', 'global'] as const)(
      'signs out the %s scope with the secret key and the access token',
      async (scope) => {
        fetchMock.mockResolvedValueOnce(empty(204));

        await expect(
          provider().signOut('access-1', scope),
        ).resolves.toBeUndefined();
        const req = requestAt();
        expect(req.method).toBe('POST');
        expect(req.url).toBe(`${URL_BASE}/auth/v1/logout?scope=${scope}`);
        expect(req.headers.get('apikey')).toBe(SECRET);
        expect(req.headers.get('authorization')).toBe('Bearer access-1');
      },
    );

    it('treats a session that is already gone as signed out', async () => {
      fetchMock.mockResolvedValueOnce(apiError(404, 'session_not_found'));
      await expect(
        provider().signOut('access-1', 'local'),
      ).resolves.toBeUndefined();
    });

    it('answers 401 UNAUTHENTICATED when Supabase refuses the token', async () => {
      fetchMock.mockResolvedValueOnce(apiError(403, 'bad_jwt'));
      expect(await codeOf(provider().signOut('access-1', 'global'))).toEqual({
        status: 401,
        code: AuthErrorCode.UNAUTHENTICATED,
      });
    });

    it('answers 503 when Supabase is down', async () => {
      fetchMock.mockResolvedValueOnce(empty(502));
      expect(await codeOf(provider().signOut('access-1', 'global'))).toEqual({
        status: 503,
        code: AuthErrorCode.AUTH_UNAVAILABLE,
      });
    });
  });

  describe('createUser (admin)', () => {
    it('creates a confirmed identity with the secret key', async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, { id: SUPABASE_ID, email: 'admin@example.com' }),
      );

      await expect(
        provider().createUser('admin@example.com', 'admin-password'),
      ).resolves.toEqual({ supabaseUserId: SUPABASE_ID });
      const req = requestAt();
      expect(req.url).toBe(`${URL_BASE}/auth/v1/admin/users`);
      expect(req.headers.get('apikey')).toBe(SECRET);
      expect(req.body).toMatchObject({
        email: 'admin@example.com',
        password: 'admin-password',
        email_confirm: true,
      });
    });

    it('maps an existing email to 409 EMAIL_TAKEN', async () => {
      fetchMock.mockResolvedValueOnce(apiError(422, 'email_exists'));
      expect(
        await codeOf(provider().createUser('admin@example.com', 'pw-pw-pw-pw')),
      ).toEqual({ status: 409, code: AuthErrorCode.EMAIL_TAKEN });
    });
  });

  describe('deleteUser (admin)', () => {
    it('deletes the identity with the secret key', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { id: SUPABASE_ID }))
        .mockResolvedValueOnce(json(200, {}));

      await expect(provider().deleteUser(SUPABASE_ID)).resolves.toBeUndefined();
      const req = requestAt(1);
      expect(req.method).toBe('DELETE');
      expect(req.url).toBe(`${URL_BASE}/auth/v1/admin/users/${SUPABASE_ID}`);
      expect(req.headers.get('apikey')).toBe(SECRET);
    });

    it('treats an identity that is already gone as deleted', async () => {
      fetchMock.mockResolvedValueOnce(apiError(404, 'user_not_found'));
      await expect(provider().deleteUser(SUPABASE_ID)).resolves.toBeUndefined();
    });

    it('answers 503 when Supabase is down', async () => {
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));
      expect(await codeOf(provider().deleteUser(SUPABASE_ID))).toEqual({
        status: 503,
        code: AuthErrorCode.AUTH_UNAVAILABLE,
      });
    });
  });

  // covers AC8: no secret, token, password or raw provider message in the logs
  it('logs only the operation, status and code of a failure', async () => {
    fetchMock
      .mockResolvedValueOnce(apiError(400, 'invalid_credentials'))
      .mockResolvedValueOnce(apiError(500, 'unexpected_failure'))
      .mockResolvedValueOnce(apiError(403, 'bad_jwt'));
    await provider()
      .signIn('dana@example.com', 'hunter2-password')
      .catch(() => null);
    await provider()
      .signUp('dana@example.com', 'hunter2-password')
      .catch(() => null);
    await provider()
      .signOut('access-secret-token', 'local')
      .catch(() => null);

    const all = logged.join('\n');
    expect(all).toMatch(/signUp/);
    for (const secret of [
      'hunter2-password',
      'access-secret-token',
      'dana@example.com',
      SECRET,
      PUBLISHABLE,
      'supabase says',
    ]) {
      expect(all).not.toContain(secret);
    }
  });

  it('builds a fresh client for every call, with no stored session and no auto refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, session(1)))
      .mockResolvedValueOnce(empty(204));
    const shared = provider();
    await shared.signIn('dana@example.com', 'pw-pw-pw-pw');
    await shared.signOut('access-1', 'local');

    const calls = jest.mocked(createClient).mock.calls;
    expect(calls.map(([url, key]) => [url, key])).toEqual([
      [URL_BASE, PUBLISHABLE],
      [URL_BASE, SECRET],
    ]);
    for (const [, , options] of calls) {
      expect(options?.auth).toEqual({
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      });
    }
  });
});
