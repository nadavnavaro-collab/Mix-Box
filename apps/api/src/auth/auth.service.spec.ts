jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { AuthErrorCode, UserRole } from '@mixbox/contracts';
import { HttpException, Logger } from '@nestjs/common';
import { AuthService } from './auth.service';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { FakeAuthProvider } from './testing/fake-auth-provider';
import { InMemoryUsers } from './testing/in-memory-users';
import { type SignAccessToken, testTokens } from './testing/test-tokens';

/** Covers auth-age-gate AC1, AC2, AC3, AC6, AC8, T4, T5, T6. */
let sign: SignAccessToken;
beforeAll(async () => {
  ({ sign } = await testTokens());
});

let provider: FakeAuthProvider;
let users: InMemoryUsers;
let service: AuthService;
let logged: string[];

beforeEach(() => {
  provider = new FakeAuthProvider(sign);
  users = new InMemoryUsers();
  service = new AuthService(provider, users.asService());
  logged = [];
  for (const level of ['log', 'warn', 'error'] as const) {
    jest
      .spyOn(Logger.prototype, level)
      .mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
  }
});
afterEach(() => jest.restoreAllMocks());

const registration = (overrides: Partial<RegisterDto> = {}): RegisterDto => ({
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'dana@example.com',
  password: 'correct horse',
  confirmPassword: 'correct horse',
  ...overrides,
});
const credentials = (overrides: Partial<LoginDto> = {}): LoginDto => ({
  email: 'dana@example.com',
  password: 'correct horse',
  ...overrides,
});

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

describe('AuthService', () => {
  describe('register', () => {
    it('creates the identity, then the local customer, and returns the session', async () => {
      const result = await service.register(
        registration({
          phone: '0521234567',
          address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12' },
        }),
      );

      const supabaseUserId = provider.identityOf('dana@example.com');
      expect(users.rows).toHaveLength(1);
      expect(users.rows[0]).toMatchObject({
        supabaseUserId,
        email: 'dana@example.com',
        role: UserRole.CUSTOMER,
        phone: '0521234567',
        city: 'חיפה',
      });
      expect(result.refreshToken).toMatch(/^refresh-/);
      expect(result.response).toEqual({
        accessToken: expect.any(String),
        user: {
          id: users.rows[0].id,
          firstName: 'דנה',
          lastName: 'לוי',
          email: 'dana@example.com',
          role: UserRole.CUSTOMER,
        },
      });
    });

    it('answers 409 EMAIL_TAKEN for an email Supabase already has, and adds no row', async () => {
      await service.register(registration());
      expect(await codeOf(service.register(registration()))).toEqual({
        status: 409,
        code: AuthErrorCode.EMAIL_TAKEN,
      });
      expect(users.rows).toHaveLength(1);
    });

    // covers AC1: no identity is left without a business user
    it('deletes the new identity when the local insert fails, and passes the failure on', async () => {
      const failure = new Error('insert failed');
      jest.spyOn(users, 'create').mockRejectedValueOnce(failure);
      const deleteUser = jest.spyOn(provider, 'deleteUser');

      await expect(service.register(registration())).rejects.toBe(failure);
      expect(deleteUser).toHaveBeenCalledTimes(1);
      expect(provider.identityOf('dana@example.com')).toBeUndefined();

      // so a retry succeeds
      await expect(service.register(registration())).resolves.toBeDefined();
      expect(users.rows).toHaveLength(1);
    });

    it('still passes the insert failure on when the compensating delete fails too, and logs it', async () => {
      const failure = new Error('insert failed');
      jest.spyOn(users, 'create').mockRejectedValueOnce(failure);
      jest
        .spyOn(provider, 'deleteUser')
        .mockRejectedValueOnce(new Error('supabase down'));

      await expect(service.register(registration())).rejects.toBe(failure);
      expect(logged.join('\n')).toMatch(/compensat|undo/i);
    });

    it('creates no local row when Supabase is unavailable', async () => {
      jest
        .spyOn(provider, 'signUp')
        .mockRejectedValueOnce(
          new HttpException({ code: AuthErrorCode.AUTH_UNAVAILABLE }, 503),
        );
      expect((await codeOf(service.register(registration()))).status).toBe(503);
      expect(users.rows).toEqual([]);
    });
  });

  describe('login', () => {
    beforeEach(() => service.register(registration()));

    it('returns the session and the local user', async () => {
      const result = await service.login(credentials());
      expect(result.response.user).toMatchObject({
        email: 'dana@example.com',
        role: UserRole.CUSTOMER,
      });
      expect(result.refreshToken).toMatch(/^refresh-/);
    });

    // covers AC2, S21: wrong credentials reveal nothing
    it.each<[string, Partial<LoginDto>]>([
      ['a wrong password', { password: 'wrong horse' }],
      ['an unknown email', { email: 'nobody@example.com' }],
    ])('answers 401 INVALID_CREDENTIALS for %s', async (_, overrides) => {
      expect(await codeOf(service.login(credentials(overrides)))).toEqual({
        status: 401,
        code: AuthErrorCode.INVALID_CREDENTIALS,
      });
    });

    // covers AC2, AC6: the identity is fine but the business user is gone
    it('answers the same 401 for a soft-deleted user, and ends the session it just opened', async () => {
      users.softDelete(users.rows[0].id);
      const signOut = jest.spyOn(provider, 'signOut');

      expect(await codeOf(service.login(credentials()))).toEqual({
        status: 401,
        code: AuthErrorCode.INVALID_CREDENTIALS,
      });
      expect(signOut).toHaveBeenCalledWith(expect.any(String), 'local');
    });

    it('answers the same 401 for an identity without a local row', async () => {
      users.rows.length = 0;
      expect(await codeOf(service.login(credentials()))).toEqual({
        status: 401,
        code: AuthErrorCode.INVALID_CREDENTIALS,
      });
    });
  });

  describe('refresh', () => {
    it('rotates the refresh token and returns a new access token', async () => {
      const first = await service.register(registration());
      const next = await service.refresh(first.refreshToken);

      expect(next.refreshToken).not.toBe(first.refreshToken);
      expect(next.response.accessToken).not.toBe(first.response.accessToken);
      expect(next.response.user.email).toBe('dana@example.com');
      // the old one is spent
      expect(await codeOf(service.refresh(first.refreshToken))).toEqual({
        status: 401,
        code: AuthErrorCode.UNAUTHENTICATED,
      });
    });

    it('answers 401 UNAUTHENTICATED for a soft-deleted user', async () => {
      const first = await service.register(registration());
      users.softDelete(users.rows[0].id);
      expect(await codeOf(service.refresh(first.refreshToken))).toEqual({
        status: 401,
        code: AuthErrorCode.UNAUTHENTICATED,
      });
    });
  });

  describe('logout', () => {
    it('ends only this session for local', async () => {
      const here = await service.register(registration());
      const there = await service.login(credentials());

      await service.logout(here.response.accessToken, 'local');

      expect((await codeOf(service.refresh(here.refreshToken))).status).toBe(
        401,
      );
      await expect(service.refresh(there.refreshToken)).resolves.toBeDefined();
    });

    it('ends every session of the user for global', async () => {
      const here = await service.register(registration());
      const there = await service.login(credentials());

      await service.logout(here.response.accessToken, 'global');

      for (const token of [here.refreshToken, there.refreshToken]) {
        expect((await codeOf(service.refresh(token))).status).toBe(401);
      }
    });
  });

  describe('me', () => {
    it('returns the local user without any password or token data', async () => {
      await service.register(registration({ phone: '0521234567' }));
      expect(await service.me(users.rows[0].id)).toEqual({
        id: users.rows[0].id,
        firstName: 'דנה',
        lastName: 'לוי',
        email: 'dana@example.com',
        role: UserRole.CUSTOMER,
      });
    });

    it('answers 401 UNAUTHENTICATED when the user is gone', async () => {
      await service.register(registration());
      users.softDelete(users.rows[0].id);
      expect(await codeOf(service.me(users.rows[0].id))).toEqual({
        status: 401,
        code: AuthErrorCode.UNAUTHENTICATED,
      });
    });
  });

  // covers AC8: passwords and tokens never in logs, emails masked
  it('logs no password, token or full email', async () => {
    const result = await service.register(registration());
    await service
      .login(credentials({ password: 'wrong horse' }))
      .catch(() => null);
    jest.spyOn(users, 'create').mockRejectedValueOnce(new Error('x'));
    await service
      .register(registration({ email: 'eve@example.com' }))
      .catch(() => null);

    const all = logged.join('\n');
    expect(all).toContain('e***@example.com');
    for (const secret of [
      'correct horse',
      'wrong horse',
      'dana@example.com',
      'eve@example.com',
      result.refreshToken,
      result.response.accessToken,
    ]) {
      expect(all).not.toContain(secret);
    }
  });
});
