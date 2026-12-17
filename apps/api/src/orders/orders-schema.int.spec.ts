import { randomUUID } from 'node:crypto';
import {
  FulfillmentMethod,
  ORDER_NUMBER_START,
  OrderStatus,
} from '@mixbox/contracts';
import { type DataSource, QueryFailedError } from 'typeorm';
import { Box } from '../boxes/entities/box.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { OrdersInit1797292800000 } from '../database/migrations/1797292800000-OrdersInit';
import { prepareTestDatabase } from '../testing/test-database';
import { User } from '../users/user.entity';
import { OrderBox } from './entities/order-box.entity';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';

/**
 * The order tables on a real Postgres, built by the migrations: what the
 * database itself refuses, so no code path can store an inconsistent order.
 */
let db: DataSource;
let variant: ProductVariant;

beforeAll(async () => {
  db = await prepareTestDatabase();
  variant = await db.manager.findOneOrFail(ProductVariant, {
    where: {},
    order: { id: 'ASC' },
  });
}, 60_000);

afterAll(() => db?.destroy());

async function newUser(): Promise<string> {
  const { identifiers } = await db.manager.insert(User, {
    supabaseUserId: randomUUID(),
    email: `${randomUUID()}@example.com`,
    firstName: 'דנה',
    lastName: 'לוי',
  });
  return identifiers[0]['id'] as string;
}

const address = { city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '50' };

async function orderRow(values: Partial<Order> = {}): Promise<Partial<Order>> {
  return {
    userId: await newUser(),
    idempotencyKey: randomUUID(),
    requestHash: 'a'.repeat(64),
    method: FulfillmentMethod.PICKUP,
    phone: '0521234567',
    regularTotal: 10000,
    discount: 1000,
    deliveryFee: 0,
    total: 9000,
    ...values,
  };
}

async function insertOrder(values: Partial<Order> = {}): Promise<Order> {
  return db.manager.save(db.manager.create(Order, await orderRow(values)));
}

const item = (orderId: number, values: Partial<OrderItem> = {}) => ({
  orderId,
  variantId: variant.id,
  productName: 'קוקה קולה',
  productUrlName: 'coca-cola',
  sizeLabel: '1.5 ליטר',
  unitPrice: 800,
  quantity: 2,
  lineTotal: 1600,
  ...values,
});

const boxRow = (orderId: number, values: Partial<OrderBox> = {}) => ({
  orderId,
  participants: 6,
  regularTotal: 10000,
  discountRate: 10,
  discount: 1000,
  finalTotal: 9000,
  ...values,
});

/** The constraint behind a failed write, to tell constraints apart. */
async function violation(write: Promise<unknown>) {
  const error = await write.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(QueryFailedError);
  return (error as QueryFailedError & { driverError: { constraint?: string } })
    .driverError.constraint;
}

describe('order tables on Postgres (checkout-order-history AC6, AC8, T3)', () => {
  it('the migrations build exactly what the entities describe', async () => {
    const pending = await db.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('reverts the migration and runs it again', async () => {
    const tables = async () =>
      (
        await db.query(
          `SELECT to_regclass('public.order') IS NOT NULL AS "order",
                  to_regclass('public.order_item') IS NOT NULL AS "item"`,
        )
      )[0] as { order: boolean; item: boolean };
    const migration = new OrdersInit1797292800000();
    const runner = db.createQueryRunner();
    try {
      await migration.down(runner);
      expect(await tables()).toEqual({ order: false, item: false });
      await migration.up(runner);
      expect(await tables()).toEqual({ order: true, item: true });
    } finally {
      await runner.release();
    }
  });

  describe('an order', () => {
    it('is numbered from 1001 up, confirmed, with a creation time', async () => {
      const first = await insertOrder();
      const second = await insertOrder();
      const stored = await db.manager.findOneByOrFail(Order, { id: first.id });
      expect(stored.orderNumber).toBe(ORDER_NUMBER_START);
      expect(stored.status).toBe(OrderStatus.CONFIRMED);
      expect(stored.createdAt).toBeInstanceOf(Date);
      expect(
        (await db.manager.findOneByOrFail(Order, { id: second.id }))
          .orderNumber,
      ).toBe(ORDER_NUMBER_START + 1);
    });

    // covers AC7 (review): a key is unique per customer, never across customers
    it('keeps each idempotency key once per customer', async () => {
      const idempotencyKey = randomUUID();
      const { userId } = await insertOrder({ idempotencyKey });
      expect(await violation(insertOrder({ idempotencyKey, userId }))).toBe(
        'UQ_order_user_idempotency_key',
      );
    });

    // covers AC7 (review): the request's hash, to catch a key replayed with another body
    it('keeps a SHA-256 of the request, in hex', async () => {
      expect(await violation(insertOrder({ requestHash: 'not-a-hash' }))).toBe(
        'CHK_order_request_hash',
      );
      expect(
        await violation(insertOrder({ requestHash: 'A'.repeat(64) })),
      ).toBe('CHK_order_request_hash');
    });

    it('lets two customers use the same key', async () => {
      const idempotencyKey = randomUUID();
      await insertOrder({ idempotencyKey });
      await expect(insertOrder({ idempotencyKey })).resolves.toBeDefined();
    });

    it('a delivery needs city, street and building number', async () => {
      expect(
        await violation(
          insertOrder({
            method: FulfillmentMethod.DELIVERY,
            city: 'תל אביב',
            street: 'דיזנגוף',
            deliveryFee: 3000,
            total: 12000,
          }),
        ),
      ).toBe('CHK_order_address');
    });

    it('a delivery may add apartment, floor and notes', async () => {
      const order = await insertOrder({
        method: FulfillmentMethod.DELIVERY,
        ...address,
        apartment: '4',
        floor: '2',
        deliveryNotes: 'קוד לבניין 1234',
        deliveryFee: 3000,
        total: 12000,
      });
      expect(
        await db.manager.findOneByOrFail(Order, { id: order.id }),
      ).toMatchObject({ ...address, apartment: '4', floor: '2' });
    });

    it.each([
      ['a city', { city: 'תל אביב' }],
      ['an apartment', { apartment: '4' }],
      ['courier notes', { deliveryNotes: 'בבקשה' }],
    ])('a pickup has no address: refuses %s', async (_, values) => {
      expect(await violation(insertOrder(values))).toBe('CHK_order_address');
    });

    it.each([
      ['a negative amount', { discount: -1, total: 10001 }],
      ['a total that doesn’t add up', { total: 9001 }],
    ])('refuses %s', async (_, values) => {
      expect(await violation(insertOrder(values))).toBe('CHK_order_amounts');
    });

    it('refuses a phone that isn’t Israeli digits', async () => {
      expect(await violation(insertOrder({ phone: '052-123456' }))).toBe(
        'CHK_order_phone',
      );
    });
  });

  describe('boxes and items', () => {
    it.each([
      [
        'participants below 1',
        { participants: 0 },
        'CHK_order_box_participants',
      ],
      [
        'a final total that doesn’t add up',
        { finalTotal: 9001 },
        'CHK_order_box_amounts',
      ],
      [
        'a discount rate above 100',
        { discountRate: 101 },
        'CHK_order_box_amounts',
      ],
    ])('a box refuses %s', async (_, values, constraint) => {
      const order = await insertOrder();
      expect(
        await violation(db.manager.insert(OrderBox, boxRow(order.id, values))),
      ).toBe(constraint);
    });

    it.each([
      [
        'a quantity below 1',
        { quantity: 0, lineTotal: 0 },
        'CHK_order_item_quantity',
      ],
      [
        'a negative price',
        { unitPrice: -1, lineTotal: -2 },
        'CHK_order_item_amounts',
      ],
      [
        'a line total that isn’t price × quantity',
        { lineTotal: 1601 },
        'CHK_order_item_amounts',
      ],
    ])('an item refuses %s', async (_, values, constraint) => {
      const order = await insertOrder();
      expect(
        await violation(db.manager.insert(OrderItem, item(order.id, values))),
      ).toBe(constraint);
    });
  });

  describe('delete rules', () => {
    async function filledOrder(boxId: number | null = null) {
      const order = await insertOrder();
      const box = await db.manager.save(
        db.manager.create(OrderBox, boxRow(order.id, { boxId })),
      );
      await db.manager.insert(OrderItem, [
        item(order.id),
        item(order.id, { orderBoxId: box.id }),
      ]);
      return { order, box };
    }

    it('deleting an order deletes its boxes and items', async () => {
      const { order, box } = await filledOrder();
      await db.manager.delete(Order, { id: order.id });
      expect(await db.manager.existsBy(OrderBox, { id: box.id })).toBe(false);
      expect(await db.manager.existsBy(OrderItem, { orderId: order.id })).toBe(
        false,
      );
    });

    it('deleting an order box deletes its items and leaves the loose ones', async () => {
      const { order, box } = await filledOrder();
      await db.manager.delete(OrderBox, { id: box.id });
      expect(
        await db.manager.findBy(OrderItem, { orderId: order.id }),
      ).toMatchObject([{ orderBoxId: null }]);
    });

    it('a user, a size or a ready-made box with an order can’t be deleted', async () => {
      const size = await db.manager.save(
        db.manager.create(ProductVariant, {
          productId: variant.productId,
          itemsPerPack: 96,
          contentPerItem: 1,
          price: 100,
          inStock: 1,
        }),
      );
      const box = await db.manager.save(
        db.manager.create(Box, {
          urlName: 'order-restrict-test',
          name: 'test',
          title: 'test',
          description: 'test',
          imagePath: '/boxes/test.svg',
        }),
      );
      const { order } = await filledOrder(box.id);
      await db.manager.insert(
        OrderItem,
        item(order.id, { variantId: size.id }),
      );

      expect(
        await violation(db.manager.delete(User, { id: order.userId })),
      ).toBe('FK_order_user');
      expect(
        await violation(db.manager.delete(ProductVariant, { id: size.id })),
      ).toBe('FK_order_item_variant');
      expect(await violation(db.manager.delete(Box, { id: box.id }))).toBe(
        'FK_order_box_box',
      );
    });
  });

  describe('users.marketingConsent', () => {
    it('is false unless the customer said yes', async () => {
      const id = await newUser();
      expect(
        (await db.manager.findOneByOrFail(User, { id })).marketingConsent,
      ).toBe(false);
    });
  });
});
