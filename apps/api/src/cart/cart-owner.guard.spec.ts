jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { randomUUID } from 'node:crypto';
import { AuthErrorCode } from '@mixbox/contracts';
import type { ExecutionContext, HttpException } from '@nestjs/common';
import { InMemoryUsers } from '../auth/testing/in-memory-users';
import { type SignAccessToken, testTokens } from '../auth/testing/test-tokens';
import type { AccessTokenVerifier } from '../auth/access-token-verifier';
import { newCartToken } from './cart-cookie';
import { CartOwnerGuard, type CartRequest } from './cart-owner.guard';

let verifier: AccessTokenVerifier;
let sign: SignAccessToken;
let users: InMemoryUsers;
let guard: CartOwnerGuard;
let supabaseUserId: string;
let userId: string;

beforeAll(async () => {
  ({ verifier, sign } = await testTokens());
});

beforeEach(async () => {
  users = new InMemoryUsers();
  supabaseUserId = randomUUID();
  ({ id: userId } = await users.create({
    supabaseUserId,
    email: 'dana@example.com',
    firstName: 'דנה',
    lastName: 'לוי',
  }));
  guard = new CartOwnerGuard(verifier, users.asService());
});

function contextFor({
  authorization,
  cookies = {},
}: {
  authorization?: string;
  cookies?: Record<string, string>;
}) {
  const request = {
    headers: authorization === undefined ? {} : { authorization },
    cookies,
  } as unknown as CartRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

async function refusal(context: ExecutionContext) {
  const error = (await guard.canActivate(context).then(
    () => null,
    (e: unknown) => e,
  )) as HttpException | null;
  expect(error).not.toBeNull();
  return { status: error?.getStatus(), body: error?.getResponse() };
}

describe('CartOwnerGuard (persistent-cart AC1, T5)', () => {
  it('a valid bearer token is the customer’s cart, whatever cookie comes along', async () => {
    const { context, request } = contextFor({
      authorization: `Bearer ${await sign(supabaseUserId)}`,
      cookies: { mixbox_cart: newCartToken() },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.cartOwner).toEqual({ kind: 'user', userId });
  });

  it('without a bearer token it is the guest of the cookie', async () => {
    const token = newCartToken();
    const { context, request } = contextFor({
      cookies: { mixbox_cart: token },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.cartOwner).toEqual({ kind: 'guest', token });
  });

  it('a guest without a (valid) cookie has no token yet', async () => {
    const { context, request } = contextFor({
      cookies: { mixbox_cart: 'forged' },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.cartOwner).toEqual({ kind: 'guest', token: null });
  });

  it('an expired bearer token is 401 TOKEN_EXPIRED, never the guest cart', async () => {
    const { context, request } = contextFor({
      authorization: `Bearer ${await sign(supabaseUserId, Math.floor(Date.now() / 1000) - 60)}`,
      cookies: { mixbox_cart: newCartToken() },
    });
    expect(await refusal(context)).toMatchObject({
      status: 401,
      body: { code: AuthErrorCode.TOKEN_EXPIRED },
    });
    expect(request.cartOwner).toBeUndefined();
  });

  it('a forged bearer token is 401 UNAUTHENTICATED', async () => {
    const { context } = contextFor({ authorization: 'Bearer not.a.jwt' });
    expect(await refusal(context)).toMatchObject({
      status: 401,
      body: { code: AuthErrorCode.UNAUTHENTICATED },
    });
  });

  it('a valid token of a user we don’t know (or soft-deleted) is 401', async () => {
    users.softDelete(userId);
    const { context } = contextFor({
      authorization: `Bearer ${await sign(supabaseUserId)}`,
    });
    expect(await refusal(context)).toMatchObject({
      status: 401,
      body: { code: AuthErrorCode.UNAUTHENTICATED },
    });
  });
});
