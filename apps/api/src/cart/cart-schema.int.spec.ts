import { randomBytes, randomUUID } from 'node:crypto';
import { type DataSource, QueryFailedError } from 'typeorm';
import { Box } from '../boxes/entities/box.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { CartInit1796688000000 } from '../database/migrations/1796688000000-CartInit';
import { prepareTestDatabase } from '../testing/test-database';
import { User } from '../users/user.entity';
import { CartBox } from './entities/cart-box.entity';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';

/**
 * The cart tables on a real Postgres, built by the migrations: what the
 * database itself refuses, and what it deletes along with a cart.
 */
let db: DataSource;
let variantIds: number[];
let boxId: number;

beforeAll(async () => {
  db = await prepareTestDatabase();
  const variants = await db.manager.find(ProductVariant, {
    order: { id: 'ASC' },
    take: 3,
  });
  variantIds = variants.map((variant) => variant.id);
  boxId = (await db.manager.findOneByOrFail(Box, { urlName: 'pre-game' })).id;
}, 60_000);

afterAll(() => db?.destroy());

const hash = () => randomBytes(32).toString('hex');

async function newUser(): Promise<string> {
  const { identifiers } = await db.manager.insert(User, {
    supabaseUserId: randomUUID(),
    email: `${randomUUID()}@example.com`,
    firstName: 'דנה',
    lastName: 'לוי',
  });
  return identifiers[0]['id'] as string;
}

const guestCart = async () =>
  db.manager.save(db.manager.create(Cart, { guestTokenHash: hash() }));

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

describe('cart tables on Postgres (persistent-cart AC1, AC4, AC5, T4)', () => {
  it('the migrations build exactly what the entities describe', async () => {
    const pending = await db.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('reverts the migration and runs it again', async () => {
    const tables = async () =>
      (
        await db.query(
          `SELECT to_regclass('public.cart') IS NOT NULL AS "cart",
                  to_regclass('public.cart_item') IS NOT NULL AS "item"`,
        )
      )[0] as { cart: boolean; item: boolean };
    const migration = new CartInit1796688000000();
    const runner = db.createQueryRunner();
    try {
      await migration.down(runner);
      expect(await tables()).toEqual({ cart: false, item: false });
      await migration.up(runner);
      expect(await tables()).toEqual({ cart: true, item: true });
    } finally {
      await runner.release();
    }
  });

  describe('a cart belongs to exactly one owner', () => {
    it('refuses a cart with neither a user nor a guest token', async () => {
      expect(await violation(db.manager.insert(Cart, {}))).toBe(
        'CHK_cart_owner',
      );
    });

    it('refuses a cart with both', async () => {
      const userId = await newUser();
      expect(
        await violation(
          db.manager.insert(Cart, { userId, guestTokenHash: hash() }),
        ),
      ).toBe('CHK_cart_owner');
    });

    it('allows one cart per user', async () => {
      const userId = await newUser();
      await db.manager.insert(Cart, { userId });
      expect(await violation(db.manager.insert(Cart, { userId }))).toBe(
        'UQ_cart_user',
      );
    });

    it('allows one cart per guest token', async () => {
      const guestTokenHash = hash();
      await db.manager.insert(Cart, { guestTokenHash });
      expect(await violation(db.manager.insert(Cart, { guestTokenHash }))).toBe(
        'UQ_cart_guest_token_hash',
      );
    });

    it('deletes a user’s cart with the user', async () => {
      const userId = await newUser();
      const { id } = await db.manager.save(db.manager.create(Cart, { userId }));
      await db.manager.delete(User, { id: userId });
      expect(await db.manager.existsBy(Cart, { id })).toBe(false);
    });
  });

  describe('lines', () => {
    it('keeps one loose line per size, so adding is an upsert', async () => {
      const cart = await guestCart();
      const line = { cartId: cart.id, variantId: variantIds[0], quantity: 1 };
      await db.manager.insert(CartItem, { ...line });
      expect(await violation(db.manager.insert(CartItem, { ...line }))).toBe(
        'UQ_cart_item_loose_variant',
      );
    });

    it('lets the same size be loose and in a box, and in two boxes', async () => {
      const cart = await guestCart();
      const [one, two] = await db.manager.save([
        db.manager.create(CartBox, { cartId: cart.id, participants: 6 }),
        db.manager.create(CartBox, { cartId: cart.id, participants: 6 }),
      ]);
      const variantId = variantIds[0];
      await db.manager.insert(CartItem, [
        { cartId: cart.id, variantId, quantity: 1 },
        { cartId: cart.id, cartBoxId: one.id, variantId, quantity: 2 },
        { cartId: cart.id, cartBoxId: two.id, variantId, quantity: 3 },
      ]);
      expect(await db.manager.countBy(CartItem, { cartId: cart.id })).toBe(3);
    });

    it('keeps each size once per box', async () => {
      const cart = await guestCart();
      const box = await db.manager.save(
        db.manager.create(CartBox, { cartId: cart.id, participants: 6 }),
      );
      const line = {
        cartId: cart.id,
        cartBoxId: box.id,
        variantId: variantIds[1],
        quantity: 1,
      };
      await db.manager.insert(CartItem, { ...line });
      expect(await violation(db.manager.insert(CartItem, { ...line }))).toBe(
        'UQ_cart_item_box_variant',
      );
    });

    it('refuses a quantity below 1 and participants below 1', async () => {
      const cart = await guestCart();
      expect(
        await violation(
          db.manager.insert(CartItem, {
            cartId: cart.id,
            variantId: variantIds[0],
            quantity: 0,
          }),
        ),
      ).toBe('CHK_cart_item_quantity');
      expect(
        await violation(
          db.manager.insert(CartBox, { cartId: cart.id, participants: 0 }),
        ),
      ).toBe('CHK_cart_box_participants');
    });
  });

  describe('delete rules', () => {
    async function filledCart() {
      const cart = await guestCart();
      const box = await db.manager.save(
        db.manager.create(CartBox, { cartId: cart.id, boxId, participants: 6 }),
      );
      await db.manager.insert(CartItem, [
        { cartId: cart.id, variantId: variantIds[0], quantity: 1 },
        {
          cartId: cart.id,
          cartBoxId: box.id,
          variantId: variantIds[1],
          quantity: 1,
        },
      ]);
      return { cart, box };
    }

    it('deleting a cart deletes its boxes and items', async () => {
      const { cart, box } = await filledCart();
      await db.manager.delete(Cart, { id: cart.id });
      expect(await db.manager.existsBy(CartBox, { id: box.id })).toBe(false);
      expect(await db.manager.existsBy(CartItem, { cartId: cart.id })).toBe(
        false,
      );
    });

    it('deleting a box deletes its items and leaves the loose ones', async () => {
      const { cart, box } = await filledCart();
      await db.manager.delete(CartBox, { id: box.id });
      expect(
        await db.manager.findBy(CartItem, { cartId: cart.id }),
      ).toMatchObject([{ cartBoxId: null, variantId: variantIds[0] }]);
    });

    it('a size or a ready-made box in a cart can’t be deleted', async () => {
      // Fresh rows, so no other table's reference answers first
      const source = await db.manager.findOneByOrFail(ProductVariant, {
        id: variantIds[0],
      });
      const size = await db.manager.save(
        db.manager.create(ProductVariant, {
          productId: source.productId,
          itemsPerPack: 97,
          contentPerItem: 1,
          price: 100,
          inStock: 1,
        }),
      );
      const box = await db.manager.save(
        db.manager.create(Box, {
          urlName: 'restrict-test',
          name: 'test',
          title: 'test',
          description: 'test',
          imagePath: '/boxes/test.svg',
        }),
      );
      const cart = await guestCart();
      const cartBox = await db.manager.save(
        db.manager.create(CartBox, {
          cartId: cart.id,
          boxId: box.id,
          participants: 6,
        }),
      );
      await db.manager.insert(CartItem, {
        cartId: cart.id,
        cartBoxId: cartBox.id,
        variantId: size.id,
        quantity: 1,
      });

      expect(
        await violation(db.manager.delete(ProductVariant, { id: size.id })),
      ).toBe('FK_cart_item_variant');
      expect(await violation(db.manager.delete(Box, { id: box.id }))).toBe(
        'FK_cart_box_box',
      );
    });
  });
});
