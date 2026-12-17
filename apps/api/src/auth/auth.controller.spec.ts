jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { AuthErrorCode, UserRole } from '@mixbox/contracts';
import { HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { CartService } from '../cart/cart.service';
import { UsersService } from '../users/users.service';
import { AccessTokenVerifier } from './access-token-verifier';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthProvider } from './auth-provider';
import { AuthService } from './auth.service';
import { AUTH_THROTTLERS } from './auth-throttling';
import { SameOriginGuard } from './same-origin.guard';
import { FakeAuthProvider } from './testing/fake-auth-provider';
import { InMemoryUsers } from './testing/in-memory-users';
import { type SignAccessToken, testTokens } from './testing/test-tokens';

/**
 * The auth endpoints over HTTP, with the real guards, pipes and throttling,
 * the fake provider and tokens signed in the test.
 * Covers auth-age-gate AC1, AC2, AC3, AC6, AC7, AC8, T4, T5, T6, T7.
 */
const APP_ORIGIN = 'https://mixbox.example';
const THIRTY_DAYS_S = 30 * 24 * 60 * 60;

let verifier: AccessTokenVerifier;
let sign: SignAccessToken;
beforeAll(async () => {
  ({ verifier, sign } = await testTokens());
});

let app: NestExpressApplication;
let provider: FakeAuthProvider;
let users: InMemoryUsers;

/**
 * The tests pose as several clients through X-Forwarded-For, so the app
 * trusts one proxy hop, as a deployment behind one load balancer does
 * (TRUST_PROXY=1). Never `trust proxy = true`: then anyone can forge the IP.
 */
async function startApp(trustProxy = 1) {
  const env: Record<string, string> = {
    NODE_ENV: 'development',
    APP_ORIGIN,
  };
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(AUTH_THROTTLERS)],
    controllers: [AuthController],
    providers: [
      AuthService,
      AuthGuard,
      SameOriginGuard,
      { provide: AuthProvider, useValue: provider },
      { provide: UsersService, useValue: users },
      { provide: AccessTokenVerifier, useValue: verifier },
      // The guest-cart merge has its own spec (auth-cart-merge.spec.ts)
      { provide: CartService, useValue: { mergeGuestCart: jest.fn() } },
      { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
    ],
  }).compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app, { trustProxy });
  await app.init();
}

beforeEach(async () => {
  provider = new FakeAuthProvider(sign);
  users = new InMemoryUsers();
  await startApp();
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await app.close();
});

const http = () => request(app.getHttpServer());

const registration = (overrides: object = {}) => ({
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'dana@example.com',
  password: 'correct horse',
  confirmPassword: 'correct horse',
  ...overrides,
});

const register = (body: object = registration(), ip = '10.0.0.1') =>
  http().post('/auth/register').set('X-Forwarded-For', ip).send(body);

const login = (
  body: object = { email: 'dana@example.com', password: 'correct horse' },
  ip = '10.0.0.1',
) => http().post('/auth/login').set('X-Forwarded-For', ip).send(body);

const refresh = (cookie?: string, origin: string | null = APP_ORIGIN) => {
  let req = http()
    .post('/auth/refresh')
    .set('Content-Type', 'application/json');
  if (origin !== null) req = req.set('Origin', origin);
  if (cookie) req = req.set('Cookie', cookie);
  return req.send({});
};

const logout = (
  path: 'logout' | 'logout-all',
  accessToken?: string,
  { origin = APP_ORIGIN as string | null, cookie = '' } = {},
) => {
  let req = http()
    .post(`/auth/${path}`)
    .set('Content-Type', 'application/json');
  if (origin !== null) req = req.set('Origin', origin);
  if (accessToken) req = req.set('Authorization', `Bearer ${accessToken}`);
  if (cookie) req = req.set('Cookie', cookie);
  return req.send({});
};

const me = (accessToken?: string) => {
  const req = http().get('/auth/me');
  return accessToken ? req.set('Authorization', `Bearer ${accessToken}`) : req;
};

/** The Set-Cookie line for mixbox_refresh, if any. */
function refreshSetCookie(res: request.Response): string | undefined {
  const lines = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  return lines.find((line) => line.startsWith('mixbox_refresh='));
}
/** What a browser would send back: `mixbox_refresh=<value>`. */
const cookieFrom = (res: request.Response) =>
  refreshSetCookie(res)?.split(';')[0] ?? '';

function expectCleared(res: request.Response) {
  const line = refreshSetCookie(res);
  expect(line).toMatch(/^mixbox_refresh=;/);
  expect(line).toContain('Path=/api/auth');
  expect(line).toMatch(/Expires=Thu, 01 Jan 1970/);
}

describe('POST /auth/register', () => {
  it('answers 201 with the access token, the user and the refresh cookie', async () => {
    const res = await register().expect(201);

    expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'user']);
    expect(res.body.user).toEqual({
      id: users.rows[0].id,
      firstName: 'דנה',
      lastName: 'לוי',
      email: 'dana@example.com',
      role: UserRole.CUSTOMER,
    });
    await expect(verifier.verify(res.body.accessToken)).resolves.toEqual({
      sub: users.rows[0].supabaseUserId,
    });

    const cookie = refreshSetCookie(res);
    expect(cookie).toMatch(/^mixbox_refresh=refresh-/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/api/auth');
    expect(cookie).toContain(`Max-Age=${THIRTY_DAYS_S}`);
    expect(cookie).not.toMatch(/Domain=/i);
    // APP_ORIGIN is https, so the cookie is Secure whatever NODE_ENV says
    expect(cookie).toContain('Secure');
  });

  it('keeps the refresh token out of the body and the response uncached', async () => {
    const res = await register().expect(201);
    const refreshToken = cookieFrom(res).split('=')[1];
    expect(JSON.stringify(res.body)).not.toContain(refreshToken);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('stores the phone as digits and the address', async () => {
    await register(
      registration({
        phone: '052-1234567',
        address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' },
      }),
    ).expect(201);
    expect(users.rows[0]).toMatchObject({
      phone: '0521234567',
      city: 'חיפה',
      street: 'הנביאים',
      buildingNumber: '12א',
    });
  });

  it('answers 409 EMAIL_TAKEN for an email that exists, in any case', async () => {
    await register().expect(201);
    const res = await register(
      registration({ email: 'DANA@example.com' }),
    ).expect(409);
    expect(res.body).toEqual({
      statusCode: 409,
      code: AuthErrorCode.EMAIL_TAKEN,
      message: expect.any(String),
    });
    expect(refreshSetCookie(res)).toBeUndefined();
  });

  it('undoes the identity when the local insert fails, so a retry succeeds', async () => {
    jest.spyOn(users, 'create').mockRejectedValueOnce(new Error('db down'));
    await register().expect(500);
    expect(provider.identityOf('dana@example.com')).toBeUndefined();
    await register().expect(201);
  });

  it.each<[string, object]>([
    ['a missing first name', { firstName: undefined }],
    ['a confirm password that differs', { confirmPassword: 'other horse' }],
    ['a short password', { password: 'short', confirmPassword: 'short' }],
    ['a bad phone', { phone: '12345' }],
    ['half an address', { address: { city: 'חיפה' } }],
    ['an unknown field', { acceptTerms: true }],
  ])('answers 400 for %s, before reaching Supabase', async (_, change) => {
    const signUp = jest.spyOn(provider, 'signUp');
    await register(registration(change)).expect(400);
    expect(signUp).not.toHaveBeenCalled();
  });

  it('never echoes the password in a validation error', async () => {
    const res = await register(
      registration({ confirmPassword: 'a-secret-typo' }),
    ).expect(400);
    expect(JSON.stringify(res.body)).not.toContain('a-secret-typo');
    expect(JSON.stringify(res.body)).not.toContain('correct horse');
  });

  // covers AC8: only application/json
  it.each([
    ['text/plain', JSON.stringify(registration())],
    [
      'application/x-www-form-urlencoded',
      'firstName=a&lastName=b&email=c%40d.co&password=12345678&confirmPassword=12345678',
    ],
  ])('answers 415 to %s', async (type, body) => {
    await http()
      .post('/auth/register')
      .set('Content-Type', type)
      .send(body)
      .expect(415);
  });

  // covers AC7: sign-up never reads or changes the 18+ answer
  it('leaves the age cookie alone', async () => {
    const res = await register().set('Cookie', 'mixbox_age=1').expect(201);
    const lines = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    expect(lines.filter((l) => l.startsWith('mixbox_age'))).toEqual([]);
  });

  it('allows 5 registrations a minute per IP, then 429', async () => {
    for (let i = 0; i < 5; i++) {
      await register(registration({ email: `u${i}@example.com` }), '10.0.0.9');
    }
    await register(
      registration({ email: 'u6@example.com' }),
      '10.0.0.9',
    ).expect(429);
    // another client is unaffected
    await register(
      registration({ email: 'u7@example.com' }),
      '10.0.0.10',
    ).expect(201);
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await register(registration(), '10.9.9.9').expect(201);
  });

  it('answers 200 with the access token, the user and the refresh cookie', async () => {
    const res = await login().expect(200);
    expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'user']);
    expect(res.body.user.email).toBe('dana@example.com');
    expect(refreshSetCookie(res)).toMatch(/^mixbox_refresh=refresh-.*HttpOnly/);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('accepts the email in any case and with spaces', async () => {
    await login({
      email: '  Dana@Example.COM ',
      password: 'correct horse',
    }).expect(200);
  });

  // covers AC2, S21: one answer for every failure
  it('answers the same 401 for a wrong password, an unknown email and a soft-deleted user', async () => {
    const wrongPassword = await login({
      email: 'dana@example.com',
      password: 'wrong horse',
    }).expect(401);
    const unknown = await login(
      {
        email: 'nobody@example.com',
        password: 'correct horse',
      },
      '10.0.0.2',
    ).expect(401);
    users.softDelete(users.rows[0].id);
    const deleted = await login(undefined, '10.0.0.3').expect(401);

    const expected = {
      statusCode: 401,
      code: AuthErrorCode.INVALID_CREDENTIALS,
      message: 'האימייל או הסיסמה שגויים',
    };
    for (const res of [wrongPassword, unknown, deleted]) {
      expect(res.body).toEqual(expected);
      expect(refreshSetCookie(res)).toBeUndefined();
    }
  });

  it('answers 503 AUTH_UNAVAILABLE when Supabase is down', async () => {
    jest.spyOn(provider, 'signIn').mockRejectedValueOnce(
      new HttpException(
        {
          statusCode: 503,
          code: AuthErrorCode.AUTH_UNAVAILABLE,
          message: 'x',
        },
        503,
      ),
    );
    const res = await login().expect(503);
    expect(res.body.code).toBe(AuthErrorCode.AUTH_UNAVAILABLE);
  });

  it('allows 5 logins a minute per IP, then 429', async () => {
    for (let i = 0; i < 5; i++) await login(undefined, '10.0.1.1').expect(200);
    await login(undefined, '10.0.1.1').expect(429);
    await login(undefined, '10.0.1.2').expect(200);
  });

  // covers T12 (security review): without a trusted proxy the header is ignored
  it('keeps one IP bucket when no proxy is trusted, however X-Forwarded-For is forged', async () => {
    await app.close();
    await startApp(0); // dana is still registered with the provider
    for (let i = 0; i < 5; i++) {
      await login(undefined, `10.0.3.${i}`).expect(200);
    }
    await login(undefined, '10.0.3.99').expect(429);
  });

  // covers AC2, T12 (security review): the email budget is per email and IP,
  // so one client's failures never lock the owner out from another
  it('allows 10 logins per 15 minutes per email and IP, in any case, then 429', async () => {
    const realNow = Date.now;
    let offset = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    // past the per-IP minute between batches, inside the 15 minutes
    for (let batch = 0; batch < 2; batch++) {
      for (let i = 0; i < 5; i++) {
        const email = i % 2 ? 'DANA@example.com' : 'dana@example.com';
        await login({ email, password: 'wrong' }, '10.0.2.1').expect(401);
      }
      offset += 61_000;
    }
    await login(undefined, '10.0.2.1').expect(429);
    // the owner, from another IP, is unaffected
    await login(undefined, '10.0.2.2').expect(200);
    // another email from the same IP is unaffected
    await login(
      { email: 'other@example.com', password: 'x' },
      '10.0.2.1',
    ).expect(401);
  });

  it('never blocks an email from a new IP because of attempts from other IPs', async () => {
    for (let i = 0; i < 10; i++) {
      await login(
        { email: 'dana@example.com', password: 'wrong' },
        `10.0.4.${i}`,
      ).expect(401);
    }
    await login(undefined, '10.0.4.99').expect(200);
  });
});

describe('POST /auth/refresh', () => {
  it('replaces the cookie with a new token and returns a new access token', async () => {
    const registered = await register().expect(201);
    const res = await refresh(cookieFrom(registered)).expect(200);

    expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'user']);
    expect(res.body.user.email).toBe('dana@example.com');
    expect(res.body.accessToken).not.toBe(registered.body.accessToken);
    expect(cookieFrom(res)).not.toBe(cookieFrom(registered));
    expect(refreshSetCookie(res)).toContain(`Max-Age=${THIRTY_DAYS_S}`);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  // covers AC3, AC9: a guest's page load is "no session", not an error (browser QA 2026-11-29)
  it('answers 204 with no body when there is no cookie, without asking Supabase', async () => {
    const spy = jest.spyOn(provider, 'refresh');
    const res = await refresh().expect(204);
    expect(res.text).toBe('');
    expect(res.headers['content-length'] ?? '0').toBe('0');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(refreshSetCookie(res)).toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
  });

  it('treats an empty cookie as no cookie', async () => {
    await refresh('mixbox_refresh=').expect(204);
  });

  it('still answers 403 to a cookieless refresh from another origin', async () => {
    await refresh(undefined, 'https://evil.example').expect(403);
  });

  it('answers 401 and clears the cookie for a token Supabase refuses (a spent one)', async () => {
    const registered = await register().expect(201);
    await refresh(cookieFrom(registered)).expect(200);
    const res = await refresh(cookieFrom(registered)).expect(401);
    expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
    expectCleared(res);
  });

  it('keeps the cookie when Supabase is down, so a later refresh can work', async () => {
    const registered = await register().expect(201);
    jest.spyOn(provider, 'refresh').mockRejectedValueOnce(
      new HttpException(
        {
          statusCode: 503,
          code: AuthErrorCode.AUTH_UNAVAILABLE,
          message: 'x',
        },
        503,
      ),
    );
    const res = await refresh(cookieFrom(registered)).expect(503);
    expect(refreshSetCookie(res)).toBeUndefined();
  });

  // covers AC8, CSRF: the cookie is read only for the web app's own origin
  it.each([
    ['no Origin', null],
    ['another origin', 'https://evil.example'],
  ])('answers 403 for %s, without touching the session', async (_, origin) => {
    const registered = await register().expect(201);
    const spy = jest.spyOn(provider, 'refresh');
    await refresh(cookieFrom(registered), origin).expect(403);
    expect(spy).not.toHaveBeenCalled();
  });

  it('answers 415 to a body that is not JSON', async () => {
    await http()
      .post('/auth/refresh')
      .set('Origin', APP_ORIGIN)
      .set('Content-Type', 'text/plain')
      .send('x')
      .expect(415);
  });

  it('allows 30 refreshes with a cookie a minute per IP, then 429', async () => {
    const spent = 'mixbox_refresh=not-a-real-token';
    for (let i = 0; i < 30; i++) await refresh(spent).expect(401);
    await refresh(spent).expect(429);
  });

  // covers AC3: guests browsing never hit the refresh limit
  it('never counts cookieless refreshes: 40 in a minute are all 204', async () => {
    for (let i = 0; i < 40; i++) await refresh().expect(204);
  });

  it('cookieless refreshes leave the whole budget to a refresh with a cookie', async () => {
    const spent = 'mixbox_refresh=not-a-real-token';
    for (let i = 0; i < 40; i++) await refresh().expect(204);
    for (let i = 0; i < 30; i++) await refresh(spent).expect(401);
    await refresh(spent).expect(429);
    await refresh().expect(204);
  });
});

describe('POST /auth/logout and /auth/logout-all', () => {
  it('logout ends this session only, clears the cookie, and answers 204', async () => {
    const here = await register().expect(201);
    const there = await login().expect(200);

    const res = await logout('logout', here.body.accessToken, {
      cookie: cookieFrom(here),
    }).expect(204);
    expectCleared(res);

    await refresh(cookieFrom(here)).expect(401);
    await refresh(cookieFrom(there)).expect(200);
  });

  it('logout-all ends every session of the user', async () => {
    const here = await register().expect(201);
    const there = await login().expect(200);

    const res = await logout('logout-all', here.body.accessToken).expect(204);
    expectCleared(res);

    await refresh(cookieFrom(here)).expect(401);
    await refresh(cookieFrom(there)).expect(401);
  });

  it.each(['logout', 'logout-all'] as const)(
    '%s needs the access token',
    async (path) => {
      const res = await logout(path).expect(401);
      expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
    },
  );

  it.each(['logout', 'logout-all'] as const)(
    '%s answers TOKEN_EXPIRED to an expired token, so the web app refreshes and retries',
    async (path) => {
      await register().expect(201);
      const expired = await sign(
        users.rows[0].supabaseUserId,
        Math.floor(Date.now() / 1000) - 1,
      );
      const res = await logout(path, expired).expect(401);
      expect(res.body.code).toBe(AuthErrorCode.TOKEN_EXPIRED);
    },
  );

  it.each(['logout', 'logout-all'] as const)(
    '%s answers 403 to another origin',
    async (path) => {
      const here = await register().expect(201);
      await logout(path, here.body.accessToken, {
        origin: 'https://evil.example',
      }).expect(403);
      await refresh(cookieFrom(here)).expect(200);
    },
  );
});

describe('GET /auth/me', () => {
  it('returns the signed-in user', async () => {
    const registered = await register().expect(201);
    const res = await me(registered.body.accessToken).expect(200);
    expect(res.body).toEqual(registered.body.user);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('answers 401 UNAUTHENTICATED without a token', async () => {
    const res = await me().expect(401);
    expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
  });

  it('answers 401 TOKEN_EXPIRED for an expired token', async () => {
    await register().expect(201);
    const expired = await sign(
      users.rows[0].supabaseUserId,
      Math.floor(Date.now() / 1000) - 1,
    );
    const res = await me(expired).expect(401);
    expect(res.body.code).toBe(AuthErrorCode.TOKEN_EXPIRED);
  });

  it('answers 401 UNAUTHENTICATED once the user is soft-deleted', async () => {
    const registered = await register().expect(201);
    users.softDelete(users.rows[0].id);
    const res = await me(registered.body.accessToken).expect(401);
    expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
  });

  it('is not rate limited', async () => {
    const registered = await register().expect(201);
    for (let i = 0; i < 40; i++) {
      await me(registered.body.accessToken).expect(200);
    }
  });
});
