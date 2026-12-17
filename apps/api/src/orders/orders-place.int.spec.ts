import { randomUUID } from 'node:crypto';
import {
  BoxGroup,
  CheckoutBlockerCode,
  type CreateOrderRequest,
  FulfillmentMethod,
  OrderErrorCode,
  type OrderErrorResponse,
  OrderStatus,
  PICKUP_POINT,
} from '@mixbox/contracts';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { Box } from '../boxes/entities/box.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { Product } from '../catalog/entities/product.entity';
import { CartItem } from '../cart/entities/cart-item.entity';
import { Cart } from '../cart/entities/cart.entity';
import { CartFixtures } from '../cart/testing/cart-fixtures';
import { prepareTestDatabase } from '../testing/test-database';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { OrderBox } from './entities/order-box.entity';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';
import { OrdersService } from './orders.service';

/**
 * Placing an order on a real Postgres: one transaction that re-prices the
 * cart, deducts stock, copies the cart into the order and clears it.
 */
const guest = { age: 'unknown' } as const;

let db: DataSource;
let orders: OrdersService;
let make: CartFixtures;
let drinks: Product;
let snacks: Product;
let games: Product;
let essentials: Product;
let beer: Product;

beforeAll(async () => {
  db = await prepareTestDatabase();
  orders = new OrdersService(db.manager, new UsersService(db.manager));
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  snacks = await make.productOf(BoxGroup.SNACKS);
  games = await make.productOf(BoxGroup.GAMES);
  essentials = await make.productOf(BoxGroup.ESSENTIALS);
  beer = await make.productOf(BoxGroup.DRINKS, true);
}, 60_000);

afterAll(() => db?.destroy());

const pickup = (shownTotal: number): CreateOrderRequest => ({
  method: FulfillmentMethod.PICKUP,
  phone: '0521234567',
  shownTotal,
});

const address = { city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '50' };

const delivery = (
  shownTotal: number,
  extra: Partial<CreateOrderRequest> = {},
): CreateOrderRequest => ({
  method: FulfillmentMethod.DELIVERY,
  address: { ...address, apartment: '4', floor: '2', notes: 'קוד 1234' },
  phone: '0521234567',
  shownTotal,
  ...extra,
});

/** The 409 a promise rejects with. */
async function refusal(promise: Promise<unknown>): Promise<OrderErrorResponse> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  expect((error as HttpException).getStatus()).toBe(HttpStatus.CONFLICT);
  return (error as HttpException).getResponse() as OrderErrorResponse;
}

const stockOf = async (size: ProductVariant) =>
  (await db.manager.findOneByOrFail(ProductVariant, { id: size.id })).inStock;

const ordersOf = (userId: string) => db.manager.countBy(Order, { userId });

describe('placing an order (checkout-order-history AC4–AC8, T5)', () => {
  it('a pickup order: stock deducted, the cart copied with snapshots and deleted', async () => {
    const { cart, userId } = await make.userCart();
    const size = await make.size(drinks, { price: 1200, inStock: 5 });
    await make.loose(cart, size, 2);

    const { order, created } = await orders.place(
      userId,
      guest,
      randomUUID(),
      pickup(2400),
    );
    expect(created).toBe(true);
    expect(order).toEqual({
      orderNumber: expect.stringMatching(/^MX-\d{4,}$/),
      status: OrderStatus.CONFIRMED,
      createdAt: expect.any(String),
      method: FulfillmentMethod.PICKUP,
      phone: '0521234567',
      address: null,
      pickupPoint: PICKUP_POINT,
      boxes: [],
      items: [
        {
          id: expect.any(Number),
          variantId: size.id,
          productName: drinks.name,
          productUrlName: drinks.urlName,
          sizeLabel: expect.any(String),
          unitPrice: 1200,
          quantity: 2,
          lineTotal: 2400,
        },
      ],
      totals: { regularTotal: 2400, discount: 0, deliveryFee: 0, total: 2400 },
    });
    expect(await stockOf(size)).toBe(3);
    expect(await db.manager.existsBy(Cart, { id: cart.id })).toBe(false);
  });

  it('copies each box with its ready-made source, discount and items; stock is summed over boxes and loose lines', async () => {
    const { cart, userId } = await make.userCart();
    const ready = await db.manager.findOneByOrFail(Box, {
      urlName: 'pre-game',
    });
    const drink = await make.size(drinks, { price: 4000, inStock: 10 });
    const snack = await make.size(snacks, { price: 2000, inStock: 10 });
    const game = await make.size(games, { price: 2000, inStock: 10 });
    const essential = await make.size(essentials, { price: 2000, inStock: 10 });
    await make.box(cart, [
      [drink, 1],
      [snack, 1],
      [game, 1],
      [essential, 1],
    ]);
    await make.box(cart, [[drink, 2]], { boxId: ready.id, participants: 4 });
    await make.loose(cart, drink, 3);

    const { order } = await orders.place(
      userId,
      guest,
      randomUUID(),
      // A full box of 100 ₪ is 10% off (90 ₪); the other isn't full: 80 ₪; loose 120 ₪
      pickup(9000 + 8000 + 12000),
    );
    expect(order.boxes).toEqual([
      expect.objectContaining({
        readyMade: null,
        participants: 6,
        regularTotal: 10000,
        discountRate: 10,
        discount: 1000,
        finalTotal: 9000,
        items: [
          expect.objectContaining({
            variantId: drink.id,
            quantity: 1,
            lineTotal: 4000,
          }),
          expect.objectContaining({ variantId: snack.id, quantity: 1 }),
          expect.objectContaining({ variantId: game.id, quantity: 1 }),
          expect.objectContaining({ variantId: essential.id, quantity: 1 }),
        ],
      }),
      expect.objectContaining({
        readyMade: { title: ready.title, imagePath: ready.imagePath },
        participants: 4,
        discountRate: 0,
        finalTotal: 8000,
        items: [expect.objectContaining({ variantId: drink.id, quantity: 2 })],
      }),
    ]);
    expect(order.items).toEqual([
      expect.objectContaining({ variantId: drink.id, quantity: 3 }),
    ]);
    expect(order.totals).toEqual({
      regularTotal: 30000,
      discount: 1000,
      deliveryFee: 0,
      total: 29000,
    });
    expect(await stockOf(drink)).toBe(10 - 1 - 2 - 3);
    const stored = await db.manager.findOneByOrFail(Order, {
      orderNumber: Number(order.orderNumber.slice(3)),
    });
    expect(
      await db.manager.findOneByOrFail(OrderBox, {
        orderId: stored.id,
        boxId: ready.id,
      }),
    ).toMatchObject({ title: ready.title });
  });

  it('a later change to the catalog never changes the order (snapshots)', async () => {
    const { cart, userId } = await make.userCart();
    const size = await make.size(drinks, { price: 1200 });
    await make.loose(cart, size);
    const { order } = await orders.place(
      userId,
      guest,
      randomUUID(),
      pickup(1200),
    );
    await db.manager.update(ProductVariant, { id: size.id }, { price: 9900 });
    const [item] = await db.manager.findBy(OrderItem, {
      orderId: (
        await db.manager.findOneByOrFail(Order, {
          orderNumber: Number(order.orderNumber.slice(3)),
        })
      ).id,
    });
    expect(item).toMatchObject({ unitPrice: 1200, lineTotal: 1200 });
  });

  describe('delivery', () => {
    it('stores the address for this order and charges 30 ₪ up to 400 ₪ (S18)', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks, { price: 20000 }), 2);
      const { order } = await orders.place(
        userId,
        guest,
        randomUUID(),
        delivery(43000),
      );
      expect(order).toMatchObject({
        method: FulfillmentMethod.DELIVERY,
        address: { ...address, apartment: '4', floor: '2', notes: 'קוד 1234' },
        pickupPoint: null,
        totals: { regularTotal: 40000, deliveryFee: 3000, total: 43000 },
      });
    });

    it('is free from 400.01 ₪ (S18)', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks, { price: 40001 }));
      const { order } = await orders.place(
        userId,
        guest,
        randomUUID(),
        delivery(40001),
      );
      expect(order.totals).toMatchObject({ deliveryFee: 0, total: 40001 });
    });

    it('a total other than the one shown is refused with the total now, and nothing changes', async () => {
      const { cart, userId } = await make.userCart();
      const size = await make.size(drinks, { price: 20000, inStock: 5 });
      await make.loose(cart, size, 2);
      // The page thought 400 ₪ was free
      expect(
        await refusal(
          orders.place(userId, guest, randomUUID(), delivery(40000)),
        ),
      ).toMatchObject({
        code: OrderErrorCode.TOTAL_CHANGED,
        total: { was: 40000, now: 43000 },
      });
      expect(await stockOf(size)).toBe(5);
      expect(await ordersOf(userId)).toBe(0);
      expect(await db.manager.existsBy(Cart, { id: cart.id })).toBe(true);
    });
  });

  describe('what can’t be ordered', () => {
    it('no cart, or an empty one: CART_EMPTY', async () => {
      const userId = await make.userId();
      expect(
        await refusal(orders.place(userId, guest, randomUUID(), pickup(0))),
      ).toMatchObject({ code: OrderErrorCode.CART_EMPTY });
      const { userId: empty } = await make.userCart();
      expect(
        await refusal(orders.place(empty, guest, randomUUID(), pickup(0))),
      ).toMatchObject({ code: OrderErrorCode.CART_EMPTY });
    });

    it('a line with an issue: CART_CHANGED naming it, and nothing changes (S4)', async () => {
      const { cart, userId } = await make.userCart();
      const fine = await make.size(drinks, { price: 1000, inStock: 5 });
      await make.loose(cart, fine);
      const short = await make.loose(
        cart,
        await make.size(snacks, { price: 1000, inStock: 1 }),
        2,
      );
      expect(
        await refusal(orders.place(userId, guest, randomUUID(), pickup(1000))),
      ).toMatchObject({
        code: OrderErrorCode.CART_CHANGED,
        blockers: [
          { code: CheckoutBlockerCode.LINE_ISSUE, id: `item:${short.id}` },
        ],
      });
      expect(await stockOf(fine)).toBe(5);
      expect(await ordersOf(userId)).toBe(0);
    });

    it('alcohol without this browser’s 18+ answer: CART_CHANGED', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(beer, { price: 1000 }));
      expect(
        await refusal(orders.place(userId, guest, randomUUID(), pickup(0))),
      ).toMatchObject({ code: OrderErrorCode.CART_CHANGED });
      const { order } = await orders.place(
        userId,
        { age: 'adult' },
        randomUUID(),
        pickup(1000),
      );
      expect(order.totals.total).toBe(1000);
    });
  });

  describe('stock (S6, S17)', () => {
    it('two customers racing for the last unit: exactly one order, stock never below 0', async () => {
      const last = await make.size(drinks, { price: 1000, inStock: 1 });
      const buyers = await Promise.all(
        [1, 2].map(async () => {
          const { cart, userId } = await make.userCart();
          await make.loose(cart, last);
          return userId;
        }),
      );
      const results = await Promise.allSettled(
        buyers.map((userId) =>
          orders.place(userId, guest, randomUUID(), pickup(1000)),
        ),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const [lost] = results.filter((r) => r.status === 'rejected');
      const body = (
        (lost as PromiseRejectedResult).reason as HttpException
      ).getResponse() as OrderErrorResponse;
      // The loser either read the cart after the winner's commit, or lost the UPDATE
      expect([
        OrderErrorCode.STOCK_CHANGED,
        OrderErrorCode.CART_CHANGED,
      ]).toContain(body.code);
      expect(await stockOf(last)).toBe(0);
      expect(
        (await Promise.all(buyers.map(ordersOf))).reduce((a, b) => a + b),
      ).toBe(1);
    });

    it('a size that runs out during the order rolls back every deduction before it (STOCK_CHANGED)', async () => {
      const { cart, userId } = await make.userCart();
      const first = await make.size(drinks, { price: 1000, inStock: 5 });
      const second = await make.size(snacks, { price: 1000, inStock: 1 });
      await make.loose(cart, first);
      await make.loose(cart, second);

      // Another transaction holds the second size, so the order waits on its UPDATE
      const other = db.createQueryRunner();
      await other.connect();
      await other.startTransaction();
      await other.query(
        `SELECT 1 FROM product_variant WHERE id = $1 FOR UPDATE`,
        [second.id],
      );
      const placing = refusal(
        orders.place(userId, guest, randomUUID(), pickup(2000)),
      );
      await waitForLockWait();
      await other.query(
        `UPDATE product_variant SET "inStock" = 0 WHERE id = $1`,
        [second.id],
      );
      await other.commitTransaction();
      await other.release();

      expect(await placing).toMatchObject({
        code: OrderErrorCode.STOCK_CHANGED,
        variantId: second.id,
      });
      expect(await stockOf(first)).toBe(5);
      expect(await ordersOf(userId)).toBe(0);
      expect(await db.manager.countBy(CartItem, { cartId: cart.id })).toBe(2);
    });
  });

  describe('idempotency (S16)', () => {
    it('the same key again returns the same order and changes nothing', async () => {
      const { cart, userId } = await make.userCart();
      const size = await make.size(drinks, { price: 1000, inStock: 5 });
      await make.loose(cart, size);
      const key = randomUUID();
      const first = await orders.place(userId, guest, key, pickup(1000));
      // A new cart since, so a second order would have something to take
      const { cart: next } = await make.userCart(userId);
      await make.loose(next, size);

      const again = await orders.place(userId, guest, key, pickup(1000));
      expect(again).toEqual({ order: first.order, created: false });
      expect(await stockOf(size)).toBe(4);
      expect(await ordersOf(userId)).toBe(1);
      expect(await db.manager.existsBy(Cart, { id: next.id })).toBe(true);
    });

    // covers AC7 (review): a reused key with another body silently answered the old order
    it('the same key with another body is a 422 and changes nothing', async () => {
      const { cart, userId } = await make.userCart();
      const size = await make.size(drinks, { price: 1000, inStock: 5 });
      await make.loose(cart, size);
      const key = randomUUID();
      await orders.place(userId, guest, key, pickup(1000));
      const { cart: next } = await make.userCart(userId);
      await make.loose(next, size);

      const error = await orders.place(userId, guest, key, delivery(4000)).then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
      expect((error as HttpException).getResponse()).toEqual({
        statusCode: 422,
        code: OrderErrorCode.IDEMPOTENCY_KEY_MISMATCH,
        message: expect.any(String),
      });
      expect(await stockOf(size)).toBe(4);
      expect(await ordersOf(userId)).toBe(1);
      expect(await db.manager.existsBy(Cart, { id: next.id })).toBe(true);
    });

    it('the same order sent again in another shape is still the same order', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks, { price: 1000 }));
      const key = randomUUID();
      const first = await orders.place(userId, guest, key, pickup(1000));
      const again = await orders.place(userId, guest, key, {
        ...pickup(1000),
        saveAddress: false,
        marketingConsent: false,
      });
      expect(again).toEqual({ order: first.order, created: false });
    });

    it('two submits at once with one key make one order', async () => {
      const { cart, userId } = await make.userCart();
      const size = await make.size(drinks, { price: 1000, inStock: 5 });
      await make.loose(cart, size);
      const key = randomUUID();
      const [a, b] = await Promise.all([
        orders.place(userId, guest, key, pickup(1000)),
        orders.place(userId, guest, key, pickup(1000)),
      ]);
      expect(a.order.orderNumber).toBe(b.order.orderNumber);
      expect([a.created, b.created].sort()).toEqual([false, true]);
      expect(await stockOf(size)).toBe(4);
    });

    // covers AC7 (review): a key is per customer, so another's is no conflict and reveals nothing
    it('another customer’s key is theirs alone: their own order, nothing of the first', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks, { price: 1000 }));
      const key = randomUUID();
      const first = await orders.place(userId, guest, key, pickup(1000));

      const { cart: theirs, userId: someoneElse } = await make.userCart();
      await make.loose(theirs, await make.size(drinks, { price: 2000 }));
      const second = await orders.place(someoneElse, guest, key, pickup(2000));
      expect(second.created).toBe(true);
      expect(second.order.orderNumber).not.toBe(first.order.orderNumber);
      expect(second.order.totals.total).toBe(2000);
      expect(await ordersOf(someoneElse)).toBe(1);
    });
  });

  describe('the profile (AC6)', () => {
    const profile = (id: string) => db.manager.findOneByOrFail(User, { id });

    it('“save for next time” overwrites the profile’s address and phone, never apartment or notes (S11)', async () => {
      const { cart, userId } = await make.userCart();
      await db.manager.update(
        User,
        { id: userId },
        {
          city: 'חיפה',
          street: 'הנביאים',
          buildingNumber: '1',
          phone: '031234567',
        },
      );
      await make.loose(cart, await make.size(drinks, { price: 1000 }));
      await orders.place(
        userId,
        guest,
        randomUUID(),
        delivery(4000, { saveAddress: true, phone: '0547654321' }),
      );
      expect(await profile(userId)).toMatchObject({
        ...address,
        phone: '0547654321',
      });
    });

    it('without it, another address is for this order only (S11)', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks, { price: 1000 }));
      await orders.place(userId, guest, randomUUID(), delivery(4000));
      expect(await profile(userId)).toMatchObject({
        city: null,
        phone: null,
      });
    });

    it('a yes to marketing is saved; a no never withdraws an earlier yes', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks, { price: 1000 }));
      await orders.place(userId, guest, randomUUID(), {
        ...pickup(1000),
        marketingConsent: true,
      });
      expect((await profile(userId)).marketingConsent).toBe(true);

      const { cart: next } = await make.userCart(userId);
      await make.loose(next, await make.size(drinks, { price: 1000 }));
      await orders.place(userId, guest, randomUUID(), {
        ...pickup(1000),
        marketingConsent: false,
      });
      expect((await profile(userId)).marketingConsent).toBe(true);
    });
  });
});

/** Until some session waits on a row lock (the order's stock UPDATE). */
async function waitForLockWait(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const [{ waiting }] = (await db.query(
      `SELECT count(*)::int AS waiting FROM pg_locks WHERE NOT granted`,
    )) as { waiting: number }[];
    if (waiting > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('the order never waited on the locked size');
}
