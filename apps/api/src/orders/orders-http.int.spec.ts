jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { randomUUID } from 'node:crypto';
import {
  BoxGroup,
  type CheckoutValidateResponse,
  FulfillmentMethod,
  type OrderView,
} from '@mixbox/contracts';
import { ConfigModule } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { configureApp } from '../app/configure-app';
import { AccessTokenVerifier } from '../auth/access-token-verifier';
import { testTokens } from '../auth/testing/test-tokens';
import { Cart } from '../cart/entities/cart.entity';
import { CartFixtures } from '../cart/testing/cart-fixtures';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { CheckoutModule } from '../checkout/checkout.module';
import { THROTTLERS } from '../common/throttle';
import { typeOrmOptions } from '../database/typeorm-options';
import { prepareTestDatabase, testDatabaseUrl } from '../testing/test-database';
import { User } from '../users/user.entity';
import { OrdersModule } from './orders.module';

/**
 * The checkout and orders modules as the app wires them, on Postgres over
 * HTTP: review, order, a repeated submit, and the history.
 */
const APP_ORIGIN = 'http://localhost:4200';

let db: DataSource;
let app: NestExpressApplication;
let make: CartFixtures;
let sign: (sub: string) => Promise<string>;

beforeAll(async () => {
  db = await prepareTestDatabase();
  make = new CartFixtures(db);
  const tokens = await testTokens();
  sign = tokens.sign;
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ NODE_ENV: 'test', APP_ORIGIN })],
      }),
      TypeOrmModule.forRoot(
        typeOrmOptions({ DATABASE_URL: testDatabaseUrl() }),
      ),
      ThrottlerModule.forRoot(THROTTLERS),
      CheckoutModule,
      OrdersModule,
    ],
  })
    .overrideProvider(AccessTokenVerifier)
    .useValue(tokens.verifier)
    .compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  app.setGlobalPrefix('api');
  configureApp(app);
  await app.init();
}, 60_000);

afterAll(async () => {
  await app?.close();
  await db?.destroy();
});

/** A customer with a Supabase-shaped token and a cart of two 120 ₪ bottles. */
async function customerWithCart() {
  const supabaseUserId = randomUUID();
  const user = await db.manager.save(
    db.manager.create(User, {
      supabaseUserId,
      email: `${randomUUID()}@example.com`,
      firstName: 'דנה',
      lastName: 'לוי',
      phone: '0521234567',
    }),
  );
  const { cart } = await make.userCart(user.id);
  const size = await make.size(await make.productOf(BoxGroup.DRINKS), {
    price: 12000,
    inStock: 5,
  });
  const line = await make.loose(cart, size, 2);
  return {
    user,
    cart,
    size,
    line,
    bearer: `Bearer ${await sign(supabaseUserId)}`,
  };
}

const http = () => request(app.getHttpServer());

describe('checkout over HTTP (checkout-order-history AC2–AC9, T5, T9)', () => {
  it('review → order → the same submit again → the cart is gone and the stock is down', async () => {
    const { user, cart, size, line, bearer } = await customerWithCart();

    const review = (
      await http()
        .post('/api/checkout/validate')
        .set('Authorization', bearer)
        .send({
          shownTotal: 24000,
          shownLines: [{ id: `item:${line.id}`, price: 24000 }],
        })
        .expect(200)
    ).body as CheckoutValidateResponse;
    expect(review).toMatchObject({
      changes: [],
      canCheckout: true,
      fulfillment: { delivery: { fee: 3000, total: 27000 } },
      contact: { phone: user.phone },
    });

    const key = randomUUID();
    const placeOrder = () =>
      http()
        .post('/api/orders')
        .set('Authorization', bearer)
        .set('Origin', APP_ORIGIN)
        .set('Idempotency-Key', key)
        .send({
          method: FulfillmentMethod.DELIVERY,
          address: { city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '50' },
          phone: '052-1234567',
          shownTotal: review.fulfillment.delivery.total,
        });
    const placed = (await placeOrder().expect(201)).body as OrderView;
    expect(placed.totals).toEqual({
      regularTotal: 24000,
      discount: 0,
      deliveryFee: 3000,
      total: 27000,
    });
    expect((await placeOrder().expect(200)).body).toEqual(placed);

    expect(await db.manager.existsBy(Cart, { id: cart.id })).toBe(false);
    expect(
      (await db.manager.findOneByOrFail(ProductVariant, { id: size.id }))
        .inStock,
    ).toBe(3);

    const history = await http()
      .get('/api/orders')
      .set('Authorization', bearer)
      .expect(200);
    expect(history.body).toEqual({
      data: [
        expect.objectContaining({
          orderNumber: placed.orderNumber,
          itemCount: 2,
          total: 27000,
        }),
      ],
      meta: { page: 1, limit: 24, total: 1 },
    });
    expect(
      (
        await http()
          .get(`/api/orders/${placed.orderNumber}`)
          .set('Authorization', bearer)
          .expect(200)
      ).body,
    ).toEqual(placed);

    const { bearer: someoneElse } = await customerWithCart();
    await http()
      .get(`/api/orders/${placed.orderNumber}`)
      .set('Authorization', someoneElse)
      .expect(404);
  });

  // covers AC7 (review): a key replayed with another body
  it('the same key with another body is a 422 IDEMPOTENCY_KEY_MISMATCH', async () => {
    const { bearer } = await customerWithCart();
    const key = randomUUID();
    const send = (body: object) =>
      http()
        .post('/api/orders')
        .set('Authorization', bearer)
        .set('Origin', APP_ORIGIN)
        .set('Idempotency-Key', key)
        .send(body);
    await send({
      method: 'pickup',
      phone: '0521234567',
      shownTotal: 24000,
    }).expect(201);
    const res = await send({
      method: 'pickup',
      phone: '0541234567',
      shownTotal: 24000,
    }).expect(422);
    expect(res.body).toMatchObject({ code: 'IDEMPOTENCY_KEY_MISMATCH' });
  });

  it('a total other than the one shown is a 409 with the total now', async () => {
    const { bearer } = await customerWithCart();
    const res = await http()
      .post('/api/orders')
      .set('Authorization', bearer)
      .set('Origin', APP_ORIGIN)
      .set('Idempotency-Key', randomUUID())
      .send({ method: 'pickup', phone: '0521234567', shownTotal: 1 })
      .expect(409);
    expect(res.body).toMatchObject({
      code: 'TOTAL_CHANGED',
      total: { was: 1, now: 24000 },
    });
  });

  // covers AC4, AC6 (review): these reached the service, saving a phone or ending in a 500
  it.each([
    [
      'an address that is a list',
      {
        method: 'delivery',
        address: [{ city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '50' }],
        shownTotal: 27000,
      },
    ],
    [
      'saving the address with pickup',
      { method: 'pickup', saveAddress: true, shownTotal: 24000 },
    ],
  ])(
    'refuses %s with a 400, the cart and profile as they were',
    async (_, body) => {
      const { user, cart, bearer } = await customerWithCart();
      await http()
        .post('/api/orders')
        .set('Authorization', bearer)
        .set('Origin', APP_ORIGIN)
        .set('Idempotency-Key', randomUUID())
        .send({ phone: '0541234567', ...body })
        .expect(400);
      expect(await db.manager.existsBy(Cart, { id: cart.id })).toBe(true);
      expect(
        (await db.manager.findOneByOrFail(User, { id: user.id })).phone,
      ).toBe('0521234567');
    },
  );
});
