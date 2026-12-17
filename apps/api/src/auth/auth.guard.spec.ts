jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { AuthErrorCode, UserRole } from '@mixbox/contracts';
import type { ExecutionContext, HttpException } from '@nestjs/common';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTPayload,
  SignJWT,
} from 'jose';
import { User } from '../users/user.entity';
import type { UsersService } from '../users/users.service';
import { AccessTokenVerifier } from './access-token-verifier';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard';

/** Covers auth-age-gate AC4, T3: the token, then the local user, then the role from our table. */
const ISSUER = 'https://project.supabase.co/auth/v1';
const SUB = '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f';
const USER_ID = 'a3e1d2c4-5b6f-4a7b-8c9d-0e1f2a3b4c5d';

let signingKey: CryptoKey;
let verifier: AccessTokenVerifier;

beforeAll(async () => {
  const pair = await generateKeyPair('ES256');
  signingKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'ES256' };
  verifier = new AccessTokenVerifier(
    createLocalJWKSet({ keys: [jwk] }),
    ISSUER,
  );
});

const sign = (claims: JWTPayload = {}, expires: string | number = '15m') =>
  new SignJWT({ sub: SUB, ...claims })
    .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
    .setIssuer(ISSUER)
    .setAudience('authenticated')
    .setExpirationTime(expires)
    .sign(signingKey);

const customer = Object.assign(new User(), {
  id: USER_ID,
  supabaseUserId: SUB,
  role: UserRole.CUSTOMER,
  email: 'dana@example.com',
});

function setup(found: User | null = customer) {
  const users = { findBySupabaseId: jest.fn().mockResolvedValue(found) };
  const guard = new AuthGuard(verifier, users as unknown as UsersService);
  return { guard, users };
}

function contextFor(authorization?: string) {
  const request = {
    headers: authorization === undefined ? {} : { authorization },
  } as AuthenticatedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { request, context };
}

async function codeOf(promise: Promise<unknown>) {
  const error = (await promise.then(
    () => null,
    (e: unknown) => e,
  )) as HttpException | null;
  return (
    error && {
      status: error.getStatus(),
      code: (error.getResponse() as { code: string }).code,
    }
  );
}
const unauthenticated = { status: 401, code: AuthErrorCode.UNAUTHENTICATED };

describe('AuthGuard', () => {
  it('lets a valid token through and attaches our id, role and the Supabase id', async () => {
    const { guard, users } = setup();
    const { request, context } = contextFor(`Bearer ${await sign()}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(users.findBySupabaseId).toHaveBeenCalledWith(SUB);
    expect(request.user).toEqual({
      id: USER_ID,
      role: UserRole.CUSTOMER,
      supabaseUserId: SUB,
    });
  });

  it('accepts the scheme in any case', async () => {
    const { guard } = setup();
    const { context } = contextFor(`bearer ${await sign()}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  // covers AC4: the token's role and metadata are never used
  it('takes the role from our table, not from the token', async () => {
    const { guard } = setup();
    const { request, context } = contextFor(
      `Bearer ${await sign({
        role: 'service_role',
        app_metadata: { role: 'ADMIN' },
        user_metadata: { role: 'ADMIN' },
      })}`,
    );
    await guard.canActivate(context);
    expect(request.user?.role).toBe(UserRole.CUSTOMER);
  });

  it.each<[string, string | undefined]>([
    ['no Authorization header', undefined],
    ['an empty header', ''],
    ['another scheme', 'Basic ZGFuYTpwdw=='],
    ['"Bearer" without a token', 'Bearer '],
    ['a token that is not a JWT', 'Bearer not-a-jwt'],
  ])('answers 401 UNAUTHENTICATED for %s', async (_, header) => {
    const { guard, users } = setup();
    const { request, context } = contextFor(header);
    expect(await codeOf(guard.canActivate(context))).toEqual(unauthenticated);
    expect(users.findBySupabaseId).not.toHaveBeenCalled();
    expect(request.user).toBeUndefined();
  });

  it('answers 401 TOKEN_EXPIRED for an expired token, without a database read', async () => {
    const { guard, users } = setup();
    const { context } = contextFor(
      `Bearer ${await sign({}, Math.floor(Date.now() / 1000) - 1)}`,
    );
    expect(await codeOf(guard.canActivate(context))).toEqual({
      status: 401,
      code: AuthErrorCode.TOKEN_EXPIRED,
    });
    expect(users.findBySupabaseId).not.toHaveBeenCalled();
  });

  // PR #52 review: a malformed sub never reaches the database (Postgres
  // would refuse it with a 500)
  it('answers 401 UNAUTHENTICATED for a genuine token whose sub is not a uuid, without a database read', async () => {
    const { guard, users } = setup();
    const { request, context } = contextFor(
      `Bearer ${await sign({ sub: 'not-a-uuid' })}`,
    );
    expect(await codeOf(guard.canActivate(context))).toEqual(unauthenticated);
    expect(users.findBySupabaseId).not.toHaveBeenCalled();
    expect(request.user).toBeUndefined();
  });

  // covers AC4, AC6: a missing or soft-deleted user (the finder skips both) is unknown
  it('answers 401 UNAUTHENTICATED when no live local user has the sub', async () => {
    const { guard } = setup(null);
    const { request, context } = contextFor(`Bearer ${await sign()}`);
    expect(await codeOf(guard.canActivate(context))).toEqual(unauthenticated);
    expect(request.user).toBeUndefined();
  });
});
