import { randomUUID } from 'node:crypto';
import {
  BoxGroup,
  FulfillmentMethod,
  OrderStatus,
  type OrderView,
} from '@mixbox/contracts';
import { NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { Product } from '../catalog/entities/product.entity';
import { CartFixtures } from '../cart/testing/cart-fixtures';
import { prepareTestDatabase } from '../testing/test-database';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { OrdersService } from './orders.service';

/** Order history on a real Postgres: the customer's own orders, from their snapshots. */
const guest = { age: 'unknown' } as const;

let db: DataSource;
let orders: OrdersService;
let make: CartFixtures;
let drinks: Product;
let snacks: Product;

beforeAll(async () => {
  db = await prepareTestDatabase();
  orders = new OrdersService(db.manager, new UsersService(db.manager));
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  snacks = await make.productOf(BoxGroup.SNACKS);
}, 60_000);

afterAll(() => db?.destroy());

/** Places a pickup order of `quantity` loose sizes plus one box, for `userId`. */
async function placed(userId: string, quantity = 1): Promise<OrderView> {
  const { cart } = await make.userCart(userId);
  const size = await make.size(drinks, { price: 1000 });
  await make.loose(cart, size, quantity);
  await make.box(cart, [[await make.size(snacks, { price: 500 }), 2]]);
  const { order } = await orders.place(userId, guest, randomUUID(), {
    method: FulfillmentMethod.PICKUP,
    phone: '0521234567',
    shownTotal: quantity * 1000 + 1000,
  });
  return order;
}

describe('order history (checkout-order-history AC9, T6)', () => {
  describe('the list', () => {
    it('is the customer’s own orders, newest first, paginated', async () => {
      const userId = await make.userId();
      const first = await placed(userId, 1);
      const second = await placed(userId, 3);
      await placed(await make.userId());

      expect(await orders.list(userId, {})).toEqual({
        data: [
          {
            orderNumber: second.orderNumber,
            status: OrderStatus.CONFIRMED,
            createdAt: second.createdAt,
            method: FulfillmentMethod.PICKUP,
            // Loose packages plus one per box, as the cart counts
            itemCount: 4,
            total: 4000,
          },
          expect.objectContaining({
            orderNumber: first.orderNumber,
            itemCount: 2,
            total: 2000,
          }),
        ],
        meta: { page: 1, limit: 24, total: 2 },
      });
      expect(await orders.list(userId, { page: 2, limit: 1 })).toEqual({
        data: [expect.objectContaining({ orderNumber: first.orderNumber })],
        meta: { page: 2, limit: 1, total: 2 },
      });
    });

    it('is empty for a customer without orders', async () => {
      expect(await orders.list(await make.userId(), {})).toEqual({
        data: [],
        meta: { page: 1, limit: 24, total: 0 },
      });
    });
  });

  describe('one order', () => {
    it('is the order as placed, even after the catalog and the profile changed (S13)', async () => {
      const userId = await make.userId();
      const order = await placed(userId, 2);
      await db.manager.update(Product, { id: drinks.id }, { name: 'שם חדש' });
      await db.manager.update(
        ProductVariant,
        { id: order.items[0].variantId },
        { price: 9999 },
      );
      await db.manager.update(User, { id: userId }, { phone: '031234567' });
      try {
        expect(await orders.find(userId, order.orderNumber)).toEqual(order);
      } finally {
        await db.manager.update(
          Product,
          { id: drinks.id },
          { name: drinks.name },
        );
      }
    });

    it.each([
      [
        'another customer’s order (S14)',
        async (mine: OrderView) => mine.orderNumber,
        true,
      ],
      ['a number no order has', async () => 'MX-999999', false],
      ['a malformed number', async () => 'MX-12; DROP', false],
      [
        'a number without the prefix',
        async (mine: OrderView) => mine.orderNumber.slice(3),
        false,
      ],
    ])('is a 404 for %s', async (_, numberOf, otherCustomer) => {
      const owner = await make.userId();
      const mine = await placed(owner);
      const asker = otherCustomer ? await make.userId() : owner;
      await expect(
        orders.find(asker, await numberOf(mine)),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
