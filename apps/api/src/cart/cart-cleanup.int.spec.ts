import { BoxGroup } from '@mixbox/contracts';
import type { DataSource } from 'typeorm';
import { prepareTestDatabase } from '../testing/test-database';
import { CartService } from './cart.service';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';
import { CartFixtures } from './testing/cart-fixtures';

let db: DataSource;
let carts: CartService;
let make: CartFixtures;

beforeAll(async () => {
  db = await prepareTestDatabase();
  carts = new CartService(db.manager);
  make = new CartFixtures(db);
}, 60_000);

afterAll(() => db?.destroy());

describe('deleting expired guest carts on Postgres (persistent-cart AC8, T11)', () => {
  it('deletes guest carts untouched for 30 days with their lines, and nothing else', async () => {
    const size = await make.size(await make.productOf(BoxGroup.DRINKS));
    const stale = await make.guestCart();
    const line = await make.loose(stale.cart, size);
    await make.box(stale.cart, [[size, 1]]);
    await make.touchedDaysAgo(stale.cart, 31);
    const recent = await make.guestCart();
    await make.touchedDaysAgo(recent.cart, 29);
    const customer = await make.userCart();
    await make.touchedDaysAgo(customer.cart, 400);

    expect(await carts.deleteExpiredGuestCarts()).toBe(1);

    expect(await db.manager.existsBy(Cart, { id: stale.cart.id })).toBe(false);
    expect(await db.manager.existsBy(CartItem, { id: line.id })).toBe(false);
    expect(await db.manager.existsBy(Cart, { id: recent.cart.id })).toBe(true);
    expect(await db.manager.existsBy(Cart, { id: customer.cart.id })).toBe(
      true,
    );
  });
});
