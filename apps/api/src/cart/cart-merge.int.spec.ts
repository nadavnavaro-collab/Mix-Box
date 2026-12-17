jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { BoxGroup, MAX_CART_BOXES } from '@mixbox/contracts';
import { ConfigModule } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import { type DataSource, In, IsNull, Not } from 'typeorm';
import { configureApp } from '../app/configure-app';
import { AccessTokenVerifier } from '../auth/access-token-verifier';
import { AuthProvider } from '../auth/auth-provider';
import { FakeAuthProvider } from '../auth/testing/fake-auth-provider';
import { testTokens } from '../auth/testing/test-tokens';
import type { Product } from '../catalog/entities/product.entity';
import { THROTTLERS } from '../common/throttle';
import { typeOrmOptions } from '../database/typeorm-options';
import { prepareTestDatabase, testDatabaseUrl } from '../testing/test-database';
import { CartModule } from './cart.module';
import { CartService } from './cart.service';
import { CartBox } from './entities/cart-box.entity';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';
import { CartFixtures } from './testing/cart-fixtures';

const APP_ORIGIN = 'http://localhost:4200';

let db: DataSource;
let carts: CartService;
let make: CartFixtures;
let drinks: Product;
let snacks: Product;

beforeAll(async () => {
  db = await prepareTestDatabase();
  carts = new CartService(db.manager);
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  snacks = await make.productOf(BoxGroup.SNACKS);
}, 60_000);

afterAll(() => db?.destroy());

const itemsOf = (cartId: number) =>
  db.manager.find(CartItem, { where: { cartId }, order: { id: 'ASC' } });

describe('merging the guest cart at login (persistent-cart AC7, T10)', () => {
  it('without a customer cart, the guest cart is simply taken over', async () => {
    const userId = await make.userId();
    const { cart, hash } = await make.guestCart();
    const line = await make.loose(cart, await make.size(drinks), 2);

    await carts.mergeGuestCart(userId, hash);

    expect(
      await db.manager.findOneByOrFail(Cart, { id: cart.id }),
    ).toMatchObject({
      userId,
      guestTokenHash: null,
    });
    expect(await itemsOf(cart.id)).toMatchObject([
      { id: line.id, quantity: 2 },
    ]);
  });

  it('sums loose items of the same size, capped at the stock less the boxes, and moves the rest', async () => {
    const { cart: mine, userId } = await make.userCart();
    const { cart: guest, hash } = await make.guestCart();
    const shared = await make.size(drinks, { inStock: 10 });
    const onlyGuest = await make.size(snacks);
    const capped = await make.size(snacks, { inStock: 5 });
    await make.loose(mine, shared, 3);
    await make.loose(guest, shared, 4);
    await make.loose(guest, onlyGuest, 1);
    await make.box(mine, [[capped, 2]]);
    await make.loose(mine, capped, 2);
    await make.loose(guest, capped, 3);

    await carts.mergeGuestCart(userId, hash);

    const loose = (await itemsOf(mine.id)).filter(
      (item) => item.cartBoxId === null,
    );
    expect(
      Object.fromEntries(loose.map((item) => [item.variantId, item.quantity])),
    ).toEqual({ [shared.id]: 7, [onlyGuest.id]: 1, [capped.id]: 3 });
    expect(await db.manager.existsBy(Cart, { id: guest.id })).toBe(false);
  });

  it('moves boxes as they are, with their items', async () => {
    const { cart: mine, userId } = await make.userCart();
    const { cart: guest, hash } = await make.guestCart();
    const cola = await make.size(drinks);
    await make.box(mine, [[cola, 1]]);
    const box = await make.box(guest, [[cola, 2]], { participants: 9 });

    await carts.mergeGuestCart(userId, hash);

    expect(
      await db.manager.findOneByOrFail(CartBox, { id: box.id }),
    ).toMatchObject({
      cartId: mine.id,
      participants: 9,
    });
    expect(
      await db.manager.findBy(CartItem, { cartBoxId: box.id }),
    ).toMatchObject([{ cartId: mine.id, variantId: cola.id, quantity: 2 }]);
    expect(await db.manager.countBy(CartBox, { cartId: mine.id })).toBe(2);
  });

  // covers persistent-cart AC5, AC7 — review: the merge could pass MAX_CART_BOXES
  it('moves the guest’s oldest boxes only up to the box limit and drops the rest', async () => {
    const { cart: mine, userId } = await make.userCart();
    const { cart: guest, hash } = await make.guestCart();
    const cola = await make.size(drinks, { inStock: 100 });
    for (let i = 0; i < 8; i++) await make.box(mine, [[cola, 1]]);
    const guestBoxes: CartBox[] = [];
    for (let i = 0; i < 5; i++) {
      guestBoxes.push(await make.box(guest, [[cola, 1]]));
    }
    const loose = await make.loose(guest, await make.size(snacks), 1);

    await carts.mergeGuestCart(userId, hash);

    const boxes = await db.manager.findBy(CartBox, { cartId: mine.id });
    expect(boxes).toHaveLength(MAX_CART_BOXES);
    expect(boxes.map((box) => box.id)).toEqual(
      expect.arrayContaining(guestBoxes.slice(0, 2).map((box) => box.id)),
    );
    expect(
      await db.manager.countBy(CartBox, {
        id: In(guestBoxes.slice(2).map((box) => box.id)),
      }),
    ).toBe(0);
    expect(
      await db.manager.countBy(CartItem, {
        cartId: mine.id,
        cartBoxId: Not(IsNull()),
      }),
    ).toBe(MAX_CART_BOXES);
    expect(
      await db.manager.findOneBy(CartItem, { id: loose.id }),
    ).toMatchObject({ cartId: mine.id });
    expect(await db.manager.countBy(Cart, { id: guest.id })).toBe(0);
  });

  it('an expired guest cart is not merged', async () => {
    const { cart: mine, userId } = await make.userCart();
    const { cart: guest, hash } = await make.guestCart();
    await make.loose(guest, await make.size(drinks));
    await make.touchedDaysAgo(guest, 31);
    await carts.mergeGuestCart(userId, hash);
    expect(await itemsOf(mine.id)).toEqual([]);
  });

  it('no guest cart changes nothing and creates no customer cart', async () => {
    const userId = await make.userId();
    await carts.mergeGuestCart(userId, 'f'.repeat(64));
    expect(await db.manager.countBy(Cart, { userId })).toBe(0);
  });
});

describe('the merge over HTTP, with the real auth and cart modules (persistent-cart AC1, AC7, T10)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const { verifier, sign } = await testTokens();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ NODE_ENV: 'test', APP_ORIGIN })],
        }),
        // In AppModule's order: the app's throttlers before the auth module's own
        ThrottlerModule.forRoot(THROTTLERS),
        TypeOrmModule.forRoot(
          typeOrmOptions({ DATABASE_URL: testDatabaseUrl() }),
        ),
        CartModule,
      ],
    })
      .overrideProvider(AuthProvider)
      .useValue(new FakeAuthProvider(sign))
      .overrideProvider(AccessTokenVerifier)
      .useValue(verifier)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    app.setGlobalPrefix('api');
    configureApp(app);
    await app.init();
  });

  afterAll(() => app?.close());

  const http = () => request(app.getHttpServer());
  const cartCookie = (res: request.Response) =>
    ([] as string[])
      .concat(res.headers['set-cookie'] ?? [])
      .find((line) => line.startsWith('mixbox_cart='));

  it('a guest’s cart becomes the new customer’s at registration, and the cookie is cleared', async () => {
    const cola = await make.size(drinks, { price: 900 });
    const added = await http()
      .post('/api/cart/items')
      .set('Origin', APP_ORIGIN)
      .send({ variantId: cola.id, quantity: 2 })
      .expect(200);
    const cookie = cartCookie(added)?.split(';')[0] ?? '';
    expect(cookie).toMatch(/^mixbox_cart=/);

    const registered = await http()
      .post('/api/auth/register')
      .set('Cookie', cookie)
      .send({
        firstName: 'דנה',
        lastName: 'לוי',
        email: 'merge@example.com',
        password: 'correct horse',
        confirmPassword: 'correct horse',
      })
      .expect(201);
    expect(cartCookie(registered)).toMatch(/^mixbox_cart=;.*Path=\/api/);

    const cart = await http()
      .get('/api/cart')
      .set('Authorization', `Bearer ${registered.body.accessToken}`)
      .expect(200);
    expect(cart.body.items).toEqual([
      expect.objectContaining({
        variantId: cola.id,
        quantity: 2,
        lineTotal: 1800,
      }),
    ]);

    const asGuestAgain = await http()
      .get('/api/cart')
      .set('Cookie', cookie)
      .expect(200);
    expect(asGuestAgain.body.items).toEqual([]);
  });

  it('at login the guest’s items join the customer’s cart', async () => {
    const cola = await make.size(drinks);
    const login = () =>
      http()
        .post('/api/auth/login')
        .send({ email: 'merge@example.com', password: 'correct horse' });
    const before = (await login().expect(200)).body.accessToken as string;
    const added = await http()
      .post('/api/cart/items')
      .set('Origin', APP_ORIGIN)
      .send({ variantId: cola.id, quantity: 1 })
      .expect(200);

    const res = await login()
      .set('Cookie', cartCookie(added)?.split(';')[0] ?? '')
      .expect(200);
    expect(res.body.accessToken).not.toBe(before);

    const cart = await http()
      .get('/api/cart')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(
      cart.body.items.map((item: { variantId: number }) => item.variantId),
    ).toContain(cola.id);
  });

  it('cart writes use the app’s limits, not the login limits', async () => {
    const cola = await make.size(drinks, { inStock: 100 });
    for (let i = 0; i < 12; i++) {
      await http()
        .post('/api/cart/items')
        .set('Origin', APP_ORIGIN)
        .send({ variantId: cola.id, quantity: 1 })
        .expect(200);
    }
  });
});
