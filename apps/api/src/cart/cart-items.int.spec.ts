import { BoxGroup, CartErrorCode } from '@mixbox/contracts';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource } from 'typeorm';
import type { Product } from '../catalog/entities/product.entity';
import { prepareTestDatabase } from '../testing/test-database';
import { CartService } from './cart.service';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';
import { CartFixtures } from './testing/cart-fixtures';

const guest = { age: 'unknown' } as const;
const adult = { age: 'adult' } as const;

let db: DataSource;
let carts: CartService;
let make: CartFixtures;
let drinks: Product;
let beer: Product;

beforeAll(async () => {
  db = await prepareTestDatabase();
  carts = new CartService(db.manager);
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  beer = await make.productOf(BoxGroup.DRINKS, true);
}, 60_000);

afterAll(() => db?.destroy());

/** The error a promise rejects with. */
async function failure(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  return error as HttpException;
}

const looseRows = (cartId: number) =>
  db.manager.find(CartItem, { where: { cartId }, order: { id: 'ASC' } });

describe('loose items (persistent-cart AC4, AC10, T7)', () => {
  describe('add', () => {
    it('creates the guest’s cart on the first write and answers with the cart', async () => {
      const hash = 'a'.repeat(64);
      const size = await make.size(drinks, { price: 800 });
      const view = await carts.addItem({ guestTokenHash: hash }, guest, {
        variantId: size.id,
        quantity: 2,
      });
      expect(view.items).toEqual([
        expect.objectContaining({
          variantId: size.id,
          quantity: 2,
          lineTotal: 1600,
        }),
      ]);
      expect(await db.manager.countBy(Cart, { guestTokenHash: hash })).toBe(1);
    });

    it('creates a customer’s cart on the first write', async () => {
      const userId = await make.userId();
      const size = await make.size(drinks);
      await carts.addItem({ userId }, guest, {
        variantId: size.id,
        quantity: 1,
      });
      expect(await db.manager.countBy(Cart, { userId })).toBe(1);
    });

    it('adds to the loose line of the same size instead of a second line', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks);
      await carts.addItem({ guestTokenHash: hash }, guest, {
        variantId: size.id,
        quantity: 2,
      });
      await carts.addItem({ guestTokenHash: hash }, guest, {
        variantId: size.id,
        quantity: 3,
      });
      expect(await looseRows(cart.id)).toMatchObject([
        { variantId: size.id, quantity: 5 },
      ]);
    });

    it('touches the cart, so an active guest cart doesn’t expire', async () => {
      const { cart, hash } = await make.guestCart();
      await make.touchedDaysAgo(cart, 20);
      await carts.addItem({ guestTokenHash: hash }, guest, {
        variantId: (await make.size(drinks)).id,
        quantity: 1,
      });
      const { updatedAt } = await db.manager.findOneByOrFail(Cart, {
        id: cart.id,
      });
      expect(Date.now() - updatedAt.getTime()).toBeLessThan(60_000);
    });

    it('an expired guest cart is gone: the write starts a new, empty one', async () => {
      const { cart, hash } = await make.guestCart();
      await make.loose(cart, await make.size(drinks));
      await make.touchedDaysAgo(cart, 31);
      const size = await make.size(drinks);
      const view = await carts.addItem({ guestTokenHash: hash }, guest, {
        variantId: size.id,
        quantity: 1,
      });
      expect(view.items.map((item) => item.variantId)).toEqual([size.id]);
      expect(await db.manager.existsBy(Cart, { id: cart.id })).toBe(false);
    });

    it('caps the whole cart’s quantity of a size, boxes included, at the stock: 409 STOCK_EXCEEDED', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { inStock: 10 });
      await make.box(cart, [[size, 4]]);
      await make.loose(cart, size, 3);

      const error = await failure(
        carts.addItem({ guestTokenHash: hash }, guest, {
          variantId: size.id,
          quantity: 4,
        }),
      );
      expect(error.getStatus()).toBe(409);
      expect(error.getResponse()).toMatchObject({
        code: CartErrorCode.STOCK_EXCEEDED,
        variantId: size.id,
        available: 3,
      });
      await carts.addItem({ guestTokenHash: hash }, guest, {
        variantId: size.id,
        quantity: 3,
      });
      expect(
        (await looseRows(cart.id)).find((row) => row.cartBoxId === null),
      ).toMatchObject({
        quantity: 6,
      });
    });

    it('refuses a size off sale with a 400, a sold-out one with a 409', async () => {
      const hash = 'b'.repeat(64);
      const offSale = await make.size(drinks, { isForSale: false });
      expect(
        await failure(
          carts.addItem({ guestTokenHash: hash }, guest, {
            variantId: offSale.id,
            quantity: 1,
          }),
        ),
      ).toEqual(new BadRequestException(`size ${offSale.id} is not available`));

      const soldOut = await make.size(drinks, { inStock: 0 });
      const error = await failure(
        carts.addItem({ guestTokenHash: hash }, guest, {
          variantId: soldOut.id,
          quantity: 1,
        }),
      );
      expect(error.getStatus()).toBe(409);
      expect(error.getResponse()).toMatchObject({ available: 0 });
    });

    it('refuses an 18+ size without the 18+ answer as not available, and adds it with it', async () => {
      const lager = await make.size(beer);
      const hash = 'c'.repeat(64);
      const error = await failure(
        carts.addItem({ guestTokenHash: hash }, guest, {
          variantId: lager.id,
          quantity: 1,
        }),
      );
      expect(error).toEqual(
        new BadRequestException(`size ${lager.id} is not available`),
      );
      const view = await carts.addItem({ guestTokenHash: hash }, adult, {
        variantId: lager.id,
        quantity: 1,
      });
      expect(view.items).toHaveLength(1);
    });

    it('refuses an unknown size the same way, so hidden and missing look alike', async () => {
      const error = await failure(
        carts.addItem({ guestTokenHash: 'd'.repeat(64) }, guest, {
          variantId: 999_999,
          quantity: 1,
        }),
      );
      expect(error).toEqual(
        new BadRequestException('size 999999 is not available'),
      );
    });

    it('a refused first write leaves no cart behind', async () => {
      const hash = 'e'.repeat(64);
      await failure(
        carts.addItem({ guestTokenHash: hash }, guest, {
          variantId: 999_999,
          quantity: 1,
        }),
      );
      expect(await db.manager.countBy(Cart, { guestTokenHash: hash })).toBe(0);
    });
  });

  describe('set quantity', () => {
    it('sets the line to the quantity asked', async () => {
      const { cart, hash } = await make.guestCart();
      const line = await make.loose(cart, await make.size(drinks), 2);
      const view = await carts.setItemQuantity(
        { guestTokenHash: hash },
        guest,
        line.id,
        5,
      );
      expect(view.items[0]).toMatchObject({ id: line.id, quantity: 5 });
    });

    it('caps it at the stock less what the boxes take', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { inStock: 10 });
      await make.box(cart, [[size, 7]]);
      const line = await make.loose(cart, size, 1);
      const error = await failure(
        carts.setItemQuantity({ guestTokenHash: hash }, guest, line.id, 4),
      );
      expect(error.getStatus()).toBe(409);
      expect(error.getResponse()).toMatchObject({ available: 3 });
      await carts.setItemQuantity({ guestTokenHash: hash }, guest, line.id, 3);
    });

    it('lets a low-stock line come down to what is left', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { inStock: 10 });
      const line = await make.loose(cart, size, 8);
      await db.query(`UPDATE product_variant SET "inStock" = 2 WHERE id = $1`, [
        size.id,
      ]);
      const view = await carts.setItemQuantity(
        { guestTokenHash: hash },
        guest,
        line.id,
        2,
      );
      expect(view.items[0]).toMatchObject({ quantity: 2, issue: null });
    });

    it('is 404 for another cart’s line and for a line in a box', async () => {
      const mine = await make.guestCart();
      const theirs = await make.guestCart();
      const size = await make.size(drinks);
      const theirLine = await make.loose(theirs.cart, size);
      await make.loose(mine.cart, size);
      const box = await make.box(mine.cart, [[await make.size(drinks), 1]]);
      const [boxed] = await db.manager.findBy(CartItem, { cartBoxId: box.id });

      for (const id of [theirLine.id, boxed.id, 999_999]) {
        expect(
          await failure(
            carts.setItemQuantity({ guestTokenHash: mine.hash }, guest, id, 1),
          ),
        ).toBeInstanceOf(NotFoundException);
      }
      expect(await looseRows(theirs.cart.id)).toMatchObject([{ quantity: 1 }]);
    });

    it('is 404 without a cart, and creates none', async () => {
      const hash = 'f'.repeat(64);
      expect(
        await failure(
          carts.setItemQuantity({ guestTokenHash: hash }, guest, 1, 1),
        ),
      ).toBeInstanceOf(NotFoundException);
      expect(await db.manager.countBy(Cart, { guestTokenHash: hash })).toBe(0);
    });
  });

  describe('remove', () => {
    it('removes the line and answers with the cart', async () => {
      const { cart, hash } = await make.guestCart();
      const keep = await make.loose(cart, await make.size(drinks));
      const drop = await make.loose(cart, await make.size(drinks));
      const view = await carts.removeItem(
        { guestTokenHash: hash },
        guest,
        drop.id,
      );
      expect(view.items.map((item) => item.id)).toEqual([keep.id]);
    });

    it('removes a needs-age line the viewer can’t see', async () => {
      const { cart, hash } = await make.guestCart();
      const line = await make.loose(cart, await make.size(beer));
      const view = await carts.removeItem(
        { guestTokenHash: hash },
        guest,
        line.id,
      );
      expect(view.items).toEqual([]);
    });

    it('is 404 for another cart’s line, which stays', async () => {
      const mine = await make.guestCart();
      const theirs = await make.guestCart();
      const line = await make.loose(theirs.cart, await make.size(drinks));
      await make.loose(mine.cart, await make.size(drinks));
      expect(
        await failure(
          carts.removeItem({ guestTokenHash: mine.hash }, guest, line.id),
        ),
      ).toBeInstanceOf(NotFoundException);
      expect(await db.manager.existsBy(CartItem, { id: line.id })).toBe(true);
    });
  });
});
