jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { randomUUID } from 'node:crypto';
import { AuthErrorCode, type CartView, MAX_BOX_LINES } from '@mixbox/contracts';
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { AccessTokenVerifier } from '../auth/access-token-verifier';
import { JsonOnlyGuard } from '../auth/json-only.guard';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { InMemoryUsers } from '../auth/testing/in-memory-users';
import { type SignAccessToken, testTokens } from '../auth/testing/test-tokens';
import { THROTTLERS } from '../common/throttle';
import { UsersService } from '../users/users.service';
import { hashCartToken, newCartToken } from './cart-cookie';
import {
  CART_READS_PER_DAY,
  CART_READS_PER_MINUTE,
  CART_WRITES_PER_MINUTE,
  CartController,
} from './cart.controller';
import { NEW_GUEST_CARTS_PER_HOUR } from './cart-throttling';
import { CartOwnerGuard } from './cart-owner.guard';
import { CartService } from './cart.service';

const APP_ORIGIN = 'https://mixbox.example';
const THIRTY_DAYS_S = 30 * 24 * 60 * 60;
const VIEW: CartView = {
  boxes: [],
  items: [],
  totals: { regularTotal: 0, discount: 0, finalTotal: 0, itemCount: 0 },
};
const guest = { age: 'unknown' };

let verifier: AccessTokenVerifier;
let sign: SignAccessToken;
beforeAll(async () => {
  ({ verifier, sign } = await testTokens());
});

let app: NestExpressApplication;
let users: InMemoryUsers;
const carts = {
  read: jest.fn(),
  addItem: jest.fn(),
  setItemQuantity: jest.fn(),
  removeItem: jest.fn(),
  addBox: jest.fn(),
  replaceBox: jest.fn(),
  removeBox: jest.fn(),
};

beforeEach(async () => {
  for (const method of Object.values(carts))
    method.mockReset().mockResolvedValue(VIEW);
  users = new InMemoryUsers();
  const env: Record<string, string> = { APP_ORIGIN };
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(THROTTLERS)],
    controllers: [CartController],
    providers: [
      CartOwnerGuard,
      SameOriginGuard,
      JsonOnlyGuard,
      { provide: CartService, useValue: carts },
      { provide: UsersService, useValue: users.asService() },
      { provide: AccessTokenVerifier, useValue: verifier },
      { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
    ],
  }).compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  app.setGlobalPrefix('api');
  configureApp(app, { trustProxy: 1 });
  await app.init();
});

afterEach(() => app.close());

const http = () => request(app.getHttpServer());

async function customer() {
  const supabaseUserId = randomUUID();
  const user = await users.create({
    supabaseUserId,
    email: 'dana@example.com',
    firstName: 'דנה',
    lastName: 'לוי',
  });
  return { userId: user.id, bearer: `Bearer ${await sign(supabaseUserId)}` };
}

const cartCookieOf = (res: request.Response) =>
  ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((line) => line.startsWith('mixbox_cart='));

type Method = 'post' | 'patch' | 'put' | 'delete';
const write = (method: Method, path: string, body?: object) => {
  const req = http()[method](`/api${path}`).set('Origin', APP_ORIGIN);
  return body === undefined ? req : req.send(body);
};

describe('GET /api/cart (persistent-cart AC1, AC2, T9)', () => {
  it('a guest without a cookie reads an empty cart and gets no cookie', async () => {
    const res = await http().get('/api/cart').expect(200);
    expect(res.body).toEqual(VIEW);
    expect(carts.read).toHaveBeenCalledWith(null, guest);
    expect(cartCookieOf(res)).toBeUndefined();
  });

  it('a guest with a cookie reads the cart of its hash', async () => {
    const token = newCartToken();
    await http()
      .get('/api/cart')
      .set('Cookie', `mixbox_cart=${token}`)
      .expect(200);
    expect(carts.read).toHaveBeenCalledWith(
      { guestTokenHash: hashCartToken(token) },
      guest,
    );
  });

  it('a customer reads their own cart, whatever cart cookie comes along', async () => {
    const { userId, bearer } = await customer();
    await http()
      .get('/api/cart')
      .set('Authorization', bearer)
      .set('Cookie', `mixbox_cart=${newCartToken()}`)
      .expect(200);
    expect(carts.read).toHaveBeenCalledWith({ userId }, guest);
  });

  it('passes the viewer’s 18+ answer', async () => {
    await http().get('/api/cart').set('Cookie', 'mixbox_age=1').expect(200);
    expect(carts.read).toHaveBeenCalledWith(null, { age: 'adult' });
  });

  it('an expired bearer token is 401 TOKEN_EXPIRED, never the guest cart', async () => {
    const supabaseUserId = randomUUID();
    await users.create({
      supabaseUserId,
      email: 'old@example.com',
      firstName: 'א',
      lastName: 'ב',
    });
    const expired = await sign(
      supabaseUserId,
      Math.floor(Date.now() / 1000) - 60,
    );
    const res = await http()
      .get('/api/cart')
      .set('Authorization', `Bearer ${expired}`)
      .set('Cookie', `mixbox_cart=${newCartToken()}`)
      .expect(401);
    expect(res.body.code).toBe(AuthErrorCode.TOKEN_EXPIRED);
    expect(carts.read).not.toHaveBeenCalled();
  });

  it('is never stored by a cache', async () => {
    const res = await http().get('/api/cart').expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('cart writes (persistent-cart AC1, AC4, AC5, AC10, T9)', () => {
  describe('the guest cookie', () => {
    it('a guest’s first write sets a new mixbox_cart cookie and writes to its hash', async () => {
      const res = await write('post', '/cart/items', {
        variantId: 10,
        quantity: 2,
      }).expect(200);
      const cookie = cartCookieOf(res);
      expect(cookie).toBeDefined();
      const token = cookie?.split(';')[0].split('=')[1] ?? '';
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Path=/api');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain(`Max-Age=${THIRTY_DAYS_S}`);
      expect(carts.addItem).toHaveBeenCalledWith(
        { guestTokenHash: hashCartToken(token) },
        guest,
        { variantId: 10, quantity: 2 },
      );
      expect(JSON.stringify(res.body)).not.toContain(token);
    });

    it('a guest’s later write keeps the token and renews the cookie’s 30 days', async () => {
      const token = newCartToken();
      const res = await write('post', '/cart/items', {
        variantId: 10,
        quantity: 1,
      })
        .set('Cookie', `mixbox_cart=${token}`)
        .expect(200);
      expect(cartCookieOf(res)).toMatch(new RegExp(`^mixbox_cart=${token};`));
      expect(carts.addItem).toHaveBeenCalledWith(
        { guestTokenHash: hashCartToken(token) },
        guest,
        expect.anything(),
      );
    });

    it('a refused write sets no cookie', async () => {
      carts.setItemQuantity.mockRejectedValue(new NotFoundException());
      const res = await write('patch', '/cart/items/5', { quantity: 1 }).expect(
        404,
      );
      expect(cartCookieOf(res)).toBeUndefined();
    });

    it('a customer’s write sets no cart cookie', async () => {
      const { userId, bearer } = await customer();
      const res = await write('post', '/cart/items', {
        variantId: 10,
        quantity: 1,
      })
        .set('Authorization', bearer)
        .expect(200);
      expect(cartCookieOf(res)).toBeUndefined();
      expect(carts.addItem).toHaveBeenCalledWith(
        { userId },
        guest,
        expect.anything(),
      );
    });
  });

  describe('routes', () => {
    it('PATCH /cart/items/:id sets the quantity of that line', async () => {
      const res = await write('patch', '/cart/items/5', { quantity: 3 }).expect(
        200,
      );
      expect(res.body).toEqual(VIEW);
      expect(carts.setItemQuantity).toHaveBeenCalledWith(
        expect.anything(),
        guest,
        5,
        3,
      );
    });

    it('DELETE /cart/items/:id removes that line', async () => {
      await write('delete', '/cart/items/5').expect(200);
      expect(carts.removeItem).toHaveBeenCalledWith(
        expect.anything(),
        guest,
        5,
      );
    });

    it('POST /cart/boxes adds the box', async () => {
      const body = {
        boxUrlName: 'friends-night',
        participants: 8,
        lines: [{ variantId: 10, packages: 2 }],
      };
      await write('post', '/cart/boxes', body).expect(200);
      expect(carts.addBox).toHaveBeenCalledWith(expect.anything(), guest, body);
    });

    it('PUT /cart/boxes/:id replaces that box', async () => {
      const body = { participants: 4, lines: [{ variantId: 10, packages: 1 }] };
      await write('put', '/cart/boxes/7', body).expect(200);
      expect(carts.replaceBox).toHaveBeenCalledWith(
        expect.anything(),
        guest,
        7,
        body,
      );
    });

    it('DELETE /cart/boxes/:id removes that box', async () => {
      await write('delete', '/cart/boxes/7').expect(200);
      expect(carts.removeBox).toHaveBeenCalledWith(expect.anything(), guest, 7);
    });
  });

  describe('safety', () => {
    it.each([
      ['post', '/cart/items', { variantId: 1, quantity: 1 }],
      ['patch', '/cart/items/1', { quantity: 1 }],
      ['delete', '/cart/items/1', undefined],
      [
        'post',
        '/cart/boxes',
        { participants: 2, lines: [{ variantId: 1, packages: 1 }] },
      ],
      [
        'put',
        '/cart/boxes/1',
        { participants: 2, lines: [{ variantId: 1, packages: 1 }] },
      ],
      ['delete', '/cart/boxes/1', undefined],
    ] as [Method, string, object | undefined][])(
      '%s %s refuses another origin or none with 403',
      async (method, path, body) => {
        const other = http()
          [method](`/api${path}`)
          .set('Origin', 'https://evil.example');
        await (body ? other.send(body) : other).expect(403);
        const none = http()[method](`/api${path}`);
        await (body ? none.send(body) : none).expect(403);
        for (const fn of Object.values(carts))
          expect(fn).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['post', '/cart/items'],
      ['patch', '/cart/items/1'],
      ['post', '/cart/boxes'],
      ['put', '/cart/boxes/1'],
    ] as [Method, string][])(
      '%s %s refuses a form post with 415',
      async (method, path) => {
        await http()
          [method](`/api${path}`)
          .set('Origin', APP_ORIGIN)
          .type('form')
          .send('quantity=1')
          .expect(415);
      },
    );

    it(`allows ${CART_WRITES_PER_MINUTE} writes a minute per IP, then 429`, async () => {
      const cookie = `mixbox_cart=${newCartToken()}`;
      for (let i = 0; i < CART_WRITES_PER_MINUTE; i++) {
        await write('post', '/cart/items', { variantId: 1, quantity: 1 })
          .set('X-Forwarded-For', '10.0.0.9')
          .set('Cookie', cookie)
          .expect(200);
      }
      await write('post', '/cart/items', { variantId: 1, quantity: 1 })
        .set('X-Forwarded-For', '10.0.0.9')
        .set('Cookie', cookie)
        .expect(429);
      await write('post', '/cart/items', { variantId: 1, quantity: 1 })
        .set('X-Forwarded-For', '10.0.0.10')
        .set('Cookie', cookie)
        .expect(200);
    });

    // covers persistent-cart AC10 — security review: reads were unthrottled
    it(`allows ${CART_READS_PER_MINUTE} reads a minute per IP, then 429`, async () => {
      expect(CART_READS_PER_MINUTE).toBe(300);
      expect(CART_READS_PER_DAY).toBe(20000);
      for (let i = 0; i < CART_READS_PER_MINUTE; i++) {
        await http()
          .get('/api/cart')
          .set('X-Forwarded-For', '10.0.0.11')
          .expect(200);
      }
      await http()
        .get('/api/cart')
        .set('X-Forwarded-For', '10.0.0.11')
        .expect(429);
      await http()
        .get('/api/cart')
        .set('X-Forwarded-For', '10.0.0.12')
        .expect(200);
    });

    // covers persistent-cart AC1, AC10 — security review: every cookie-less
    // write opened a new guest cart
    describe(`new guest carts: ${NEW_GUEST_CARTS_PER_HOUR} an hour per IP`, () => {
      const addItem = (ip: string) =>
        write('post', '/cart/items', { variantId: 1, quantity: 1 }).set(
          'X-Forwarded-For',
          ip,
        );
      const addBox = (ip: string) =>
        write('post', '/cart/boxes', {
          participants: 2,
          lines: [{ variantId: 1, packages: 1 }],
        }).set('X-Forwarded-For', ip);

      it('counts cookie-less adds of items and boxes together, then 429', async () => {
        expect(NEW_GUEST_CARTS_PER_HOUR).toBe(20);
        for (let i = 0; i < NEW_GUEST_CARTS_PER_HOUR; i++) {
          await (i % 2 ? addItem : addBox)('10.0.1.1').expect(200);
        }
        await addItem('10.0.1.1').expect(429);
        await addBox('10.0.1.1').expect(429);
        await addItem('10.0.1.2').expect(200);
      });

      it('a guest with a cookie, a customer and a cookie-less change of a line are not counted', async () => {
        for (let i = 0; i < NEW_GUEST_CARTS_PER_HOUR; i++) {
          await addItem('10.0.1.3').expect(200);
        }
        await addItem('10.0.1.3')
          .set('Cookie', `mixbox_cart=${newCartToken()}`)
          .expect(200);
        const { bearer } = await customer();
        await addBox('10.0.1.3').set('Authorization', bearer).expect(200);
        await write('patch', '/cart/items/1', { quantity: 1 })
          .set('X-Forwarded-For', '10.0.1.3')
          .expect(200);
      });

      it('a cookie-less change of a line never uses up the budget', async () => {
        for (let i = 0; i < NEW_GUEST_CARTS_PER_HOUR + 5; i++) {
          await write('delete', '/cart/items/1')
            .set('X-Forwarded-For', '10.0.1.4')
            .expect(200);
        }
        await addItem('10.0.1.4').expect(200);
      });
    });
  });

  describe('validation: a 400 before the service runs', () => {
    it.each([
      ['a quantity of 0', { variantId: 1, quantity: 0 }],
      ['a fractional quantity', { variantId: 1, quantity: 1.5 }],
      ['a text quantity', { variantId: 1, quantity: '2' }],
      ['no variant', { quantity: 1 }],
      ['an id past Postgres int', { variantId: 2 ** 31, quantity: 1 }],
      [
        'an unknown field, such as a price',
        { variantId: 1, quantity: 1, price: 1 },
      ],
    ])('POST /cart/items with %s', async (_case, body) => {
      await write('post', '/cart/items', body).expect(400);
      expect(carts.addItem).not.toHaveBeenCalled();
    });

    it.each([['abc'], ['0'], ['1.5'], ['2147483648']])(
      'a path id of %s',
      async (id) => {
        await write('patch', `/cart/items/${id}`, { quantity: 1 }).expect(400);
        await write('delete', `/cart/boxes/${id}`).expect(400);
        expect(carts.setItemQuantity).not.toHaveBeenCalled();
        expect(carts.removeBox).not.toHaveBeenCalled();
      },
    );

    const line = { variantId: 1, packages: 1 };
    it.each([
      ['no lines', { participants: 2, lines: [] }],
      [
        `more than ${MAX_BOX_LINES} lines`,
        {
          participants: 2,
          lines: Array.from({ length: MAX_BOX_LINES + 1 }, (_, i) => ({
            variantId: i + 1,
            packages: 1,
          })),
        },
      ],
      ['one participant', { participants: 1, lines: [line] }],
      ['no participants', { lines: [line] }],
      [
        'a malformed box name',
        { boxUrlName: 'Friends Night', participants: 2, lines: [line] },
      ],
      [
        '0 packages',
        { participants: 2, lines: [{ variantId: 1, packages: 0 }] },
      ],
    ])('POST /cart/boxes with %s', async (_case, body) => {
      await write('post', '/cart/boxes', body).expect(400);
      await write('put', '/cart/boxes/1', body).expect(400);
      expect(carts.addBox).not.toHaveBeenCalled();
      expect(carts.replaceBox).not.toHaveBeenCalled();
    });
  });
});
