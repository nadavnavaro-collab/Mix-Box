jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { hashCartToken, newCartToken } from '../cart/cart-cookie';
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
import { testTokens } from './testing/test-tokens';

const APP_ORIGIN = 'https://mixbox.example';

let app: NestExpressApplication;
let users: InMemoryUsers;
const carts = { mergeGuestCart: jest.fn() };
let logged: jest.SpyInstance;

beforeEach(async () => {
  const { verifier, sign } = await testTokens();
  users = new InMemoryUsers();
  carts.mergeGuestCart.mockReset().mockResolvedValue(undefined);
  const env: Record<string, string> = { NODE_ENV: 'development', APP_ORIGIN };
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(AUTH_THROTTLERS)],
    controllers: [AuthController],
    providers: [
      AuthService,
      AuthGuard,
      SameOriginGuard,
      { provide: AuthProvider, useValue: new FakeAuthProvider(sign) },
      { provide: UsersService, useValue: users },
      { provide: AccessTokenVerifier, useValue: verifier },
      { provide: CartService, useValue: carts },
      { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
    ],
  }).compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  await app.init();
  logged = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await app.close();
});

const http = () => request(app.getHttpServer());
const registration = {
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'dana@example.com',
  password: 'correct horse',
  confirmPassword: 'correct horse',
};
const cartCookie = (res: request.Response) =>
  ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((line) => line.startsWith('mixbox_cart='));

describe('the guest cart joins the customer’s at login and registration (persistent-cart AC7, T10)', () => {
  it('register merges the cookie’s cart into the new user’s and clears the cookie', async () => {
    const token = newCartToken();
    const res = await http()
      .post('/auth/register')
      .set('Cookie', `mixbox_cart=${token}`)
      .send(registration)
      .expect(201);
    expect(carts.mergeGuestCart).toHaveBeenCalledWith(
      res.body.user.id,
      hashCartToken(token),
    );
    expect(cartCookie(res)).toMatch(/^mixbox_cart=;/);
    expect(cartCookie(res)).toContain('Path=/api');
  });

  it('login merges too', async () => {
    await http().post('/auth/register').send(registration).expect(201);
    const token = newCartToken();
    const res = await http()
      .post('/auth/login')
      .set('Cookie', `mixbox_cart=${token}`)
      .send({ email: registration.email, password: registration.password })
      .expect(200);
    expect(carts.mergeGuestCart).toHaveBeenCalledWith(
      res.body.user.id,
      hashCartToken(token),
    );
  });

  it('without a cart cookie there is nothing to merge', async () => {
    const res = await http()
      .post('/auth/register')
      .send(registration)
      .expect(201);
    expect(carts.mergeGuestCart).not.toHaveBeenCalled();
    expect(cartCookie(res)).toBeUndefined();
  });

  it('a refresh never merges', async () => {
    const registered = await http()
      .post('/auth/register')
      .send(registration)
      .expect(201);
    const refresh = ([] as string[])
      .concat(registered.headers['set-cookie'])
      .find((line) => line.startsWith('mixbox_refresh='))
      ?.split(';')[0];
    carts.mergeGuestCart.mockClear();
    await http()
      .post('/auth/refresh')
      .set('Origin', APP_ORIGIN)
      .set('Cookie', `${refresh}; mixbox_cart=${newCartToken()}`)
      .send({})
      .expect(200);
    expect(carts.mergeGuestCart).not.toHaveBeenCalled();
  });

  it('a failed merge never fails the login: logged without the token, the cookie kept', async () => {
    const token = newCartToken();
    carts.mergeGuestCart.mockRejectedValue(
      new Error(`duplicate key (guestTokenHash)=(${hashCartToken(token)})`),
    );
    const res = await http()
      .post('/auth/register')
      .set('Cookie', `mixbox_cart=${token}`)
      .send(registration)
      .expect(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(cartCookie(res)).toBeUndefined();
    expect(logged).toHaveBeenCalled();
    const text = JSON.stringify(logged.mock.calls);
    expect(text).not.toContain(token);
    expect(text).not.toContain(hashCartToken(token));
    expect(text).not.toContain(registration.email);
  });
});
