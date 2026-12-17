jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { randomUUID } from 'node:crypto';
import {
  AuthErrorCode,
  DELIVERY_NOTES_MAX_LENGTH,
  FulfillmentMethod,
} from '@mixbox/contracts';
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { AccessTokenVerifier } from '../auth/access-token-verifier';
import { AuthGuard } from '../auth/auth.guard';
import { JsonOnlyGuard } from '../auth/json-only.guard';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { InMemoryUsers } from '../auth/testing/in-memory-users';
import { type SignAccessToken, testTokens } from '../auth/testing/test-tokens';
import { THROTTLERS } from '../common/throttle';
import { UsersService } from '../users/users.service';
import {
  ORDERS_PLACED_PER_MINUTE,
  OrdersController,
} from './orders.controller';
import { OrdersService } from './orders.service';

const APP_ORIGIN = 'https://mixbox.example';
const ORDER = { orderNumber: 'MX-1001' };

let verifier: AccessTokenVerifier;
let sign: SignAccessToken;
beforeAll(async () => {
  ({ verifier, sign } = await testTokens());
});

let app: NestExpressApplication;
let users: InMemoryUsers;
const orders = { place: jest.fn(), list: jest.fn(), find: jest.fn() };

beforeEach(async () => {
  orders.place.mockReset().mockResolvedValue({ order: ORDER, created: true });
  users = new InMemoryUsers();
  const env: Record<string, string> = { APP_ORIGIN };
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(THROTTLERS)],
    controllers: [OrdersController],
    providers: [
      AuthGuard,
      JsonOnlyGuard,
      SameOriginGuard,
      { provide: OrdersService, useValue: orders },
      { provide: UsersService, useValue: users },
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

const pickup = {
  method: FulfillmentMethod.PICKUP,
  phone: '052-1234567',
  shownTotal: 2400,
};
const address = { city: ' תל אביב ', street: 'דיזנגוף', buildingNumber: '50' };

function post(
  body: object,
  {
    bearer,
    key = randomUUID(),
    origin = APP_ORIGIN,
  }: { bearer?: string; key?: string | null; origin?: string } = {},
) {
  let req = request(app.getHttpServer())
    .post('/api/orders')
    .set('Origin', origin);
  if (bearer) req = req.set('Authorization', bearer);
  if (key !== null) req = req.set('Idempotency-Key', key);
  return req.send(body);
}

describe('POST /api/orders (checkout-order-history AC4, AC7, T5)', () => {
  it('needs a logged-in customer', async () => {
    const res = await post(pickup).expect(401);
    expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
    expect(orders.place).not.toHaveBeenCalled();
  });

  it('places the order for the customer, with the key, the age answer and the phone as digits: 201', async () => {
    const { userId, bearer } = await customer();
    const key = randomUUID();
    const res = await post(pickup, { bearer, key })
      .set('Cookie', 'mixbox_age=1')
      .expect(201);
    expect(res.body).toEqual(ORDER);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(orders.place).toHaveBeenCalledWith(userId, { age: 'adult' }, key, {
      ...pickup,
      phone: '0521234567',
    });
  });

  it('a repeated key answers the same order with 200 (S16)', async () => {
    const { bearer } = await customer();
    orders.place.mockResolvedValue({ order: ORDER, created: false });
    expect((await post(pickup, { bearer }).expect(200)).body).toEqual(ORDER);
  });

  it.each([
    ['no key', null],
    ['a key that isn’t a UUID', 'order-1'],
    // covers AC4 (review): only a random (v4) UUID, as the browser makes them
    ['a UUID that isn’t random (v1)', 'a0eebc99-9c0b-11ee-b9d1-0242ac120002'],
  ])('refuses %s with a 400', async (_, key) => {
    const { bearer } = await customer();
    await post(pickup, { bearer, key }).expect(400);
    expect(orders.place).not.toHaveBeenCalled();
  });

  it('refuses another origin and a body that isn’t JSON', async () => {
    const { bearer } = await customer();
    await post(pickup, { bearer, origin: 'https://evil.example' }).expect(403);
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Origin', APP_ORIGIN)
      .set('Authorization', bearer)
      .set('Idempotency-Key', randomUUID())
      .set('Content-Type', 'text/plain')
      .send('method=pickup')
      .expect(415);
    expect(orders.place).not.toHaveBeenCalled();
  });

  it('a delivery takes the address trimmed, with apartment, floor and notes', async () => {
    const { bearer } = await customer();
    await post(
      {
        method: FulfillmentMethod.DELIVERY,
        address: { ...address, apartment: ' 4 ', floor: '', notes: 'קוד 1234' },
        phone: '0521234567',
        saveAddress: true,
        marketingConsent: true,
        shownTotal: 5400,
      },
      { bearer },
    ).expect(201);
    expect(orders.place.mock.calls[0][3]).toEqual({
      method: FulfillmentMethod.DELIVERY,
      address: {
        city: 'תל אביב',
        street: 'דיזנגוף',
        buildingNumber: '50',
        apartment: '4',
        notes: 'קוד 1234',
      },
      phone: '0521234567',
      saveAddress: true,
      marketingConsent: true,
      shownTotal: 5400,
    });
  });

  it.each([
    ['delivery without an address', { method: 'delivery' }, 'address'],
    [
      'delivery without a building number',
      {
        method: 'delivery',
        address: { city: 'תל אביב', street: 'דיזנגוף' },
      },
      'address',
    ],
    ['pickup with an address (S12)', { address }, 'address'],
    // covers AC4 (review): an address list reached the service and ended in a 500
    [
      'an address that is a list',
      { method: 'delivery', address: [address] },
      'address',
    ],
    // covers AC6 (review): pickup with saveAddress overwrote the profile's phone
    ['saving the address with pickup', { saveAddress: true }, 'saveAddress'],
    ['no phone', { phone: undefined }, 'phone'],
    ['a phone that isn’t Israeli', { phone: '+972521234567' }, 'phone'],
    ['an unknown method', { method: 'drone' }, 'method'],
    ['no shown total', { shownTotal: undefined }, 'shownTotal'],
    ['a fractional total', { shownTotal: 10.5 }, 'shownTotal'],
    [
      'courier notes too long',
      {
        method: 'delivery',
        address: {
          ...address,
          notes: 'א'.repeat(DELIVERY_NOTES_MAX_LENGTH + 1),
        },
      },
      'address',
    ],
    [
      'a card number, which is never sent',
      { cardNumber: '4111111111111111' },
      'cardNumber',
    ],
    ['a price the client made up', { total: 1 }, 'total'],
  ])('refuses %s with a 400', async (_, change, field) => {
    const { bearer } = await customer();
    const res = await post({ ...pickup, ...change }, { bearer }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain(field);
    expect(orders.place).not.toHaveBeenCalled();
  });

  // covers AC4 (security review): the budget was per IP, so one customer could spread it over many
  it('takes an unticked "save the address" with pickup', async () => {
    const { bearer } = await customer();
    await post({ ...pickup, saveAddress: false }, { bearer }).expect(201);
    expect(orders.place.mock.calls[0][3]).toMatchObject({ saveAddress: false });
  });

  it(`is throttled per customer: ${ORDERS_PLACED_PER_MINUTE} a minute, from any IP`, async () => {
    const { bearer } = await customer();
    for (let i = 0; i < ORDERS_PLACED_PER_MINUTE; i++) {
      await post(pickup, { bearer })
        .set('X-Forwarded-For', `203.0.113.${i + 1}`)
        .expect(201);
    }
    await post(pickup, { bearer })
      .set('X-Forwarded-For', '198.51.100.7')
      .expect(429);
  });

  it('gives another customer behind the same IP their own budget', async () => {
    const dana = await customer();
    const noa = await customer();
    for (let i = 0; i < ORDERS_PLACED_PER_MINUTE; i++) {
      await post(pickup, { bearer: dana.bearer })
        .set('X-Forwarded-For', '203.0.113.9')
        .expect(201);
    }
    await post(pickup, { bearer: dana.bearer })
      .set('X-Forwarded-For', '203.0.113.9')
      .expect(429);
    await post(pickup, { bearer: noa.bearer })
      .set('X-Forwarded-For', '203.0.113.9')
      .expect(201);
  });
});

describe('GET /api/orders and /api/orders/:orderNumber (checkout-order-history AC9, T6)', () => {
  const PAGE = { data: [], meta: { page: 1, limit: 24, total: 0 } };
  const get = (path: string, bearer?: string) => {
    const req = request(app.getHttpServer()).get(`/api${path}`);
    return bearer ? req.set('Authorization', bearer) : req;
  };

  beforeEach(() => {
    orders.list.mockReset().mockResolvedValue(PAGE);
    orders.find.mockReset().mockResolvedValue(ORDER);
  });

  it('need a logged-in customer', async () => {
    await get('/orders').expect(401);
    await get('/orders/MX-1001').expect(401);
    expect(orders.list).not.toHaveBeenCalled();
    expect(orders.find).not.toHaveBeenCalled();
  });

  it('lists the customer’s own orders, a page at a time, uncached', async () => {
    const { userId, bearer } = await customer();
    const res = await get('/orders?page=2&limit=5', bearer).expect(200);
    expect(res.body).toEqual(PAGE);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(orders.list).toHaveBeenCalledWith(userId, { page: 2, limit: 5 });
  });

  // covers AC9 (review): a huge page made the database skip that many rows
  it.each(['page=0', 'page=10001', 'limit=101', 'limit=x', 'userId=someone'])(
    'refuses ?%s with a 400',
    async (query) => {
      const { bearer } = await customer();
      await get(`/orders?${query}`, bearer).expect(400);
    },
  );

  it('takes the last page there can be', async () => {
    const { userId, bearer } = await customer();
    await get('/orders?page=10000', bearer).expect(200);
    expect(orders.list).toHaveBeenCalledWith(userId, { page: 10_000 });
  });

  it('shows one of the customer’s orders by its number, uncached', async () => {
    const { userId, bearer } = await customer();
    const res = await get('/orders/MX-1001', bearer).expect(200);
    expect(res.body).toEqual(ORDER);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(orders.find).toHaveBeenCalledWith(userId, 'MX-1001');
  });

  it('passes on the service’s 404 for an order that isn’t theirs (S14)', async () => {
    const { bearer } = await customer();
    orders.find.mockRejectedValue(new NotFoundException('Order not found'));
    await get('/orders/MX-1002', bearer).expect(404);
  });
});
