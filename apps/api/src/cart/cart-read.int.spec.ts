import { BoxGroup, CartIssueCode, isHiddenCartItem } from '@mixbox/contracts';
import type { DataSource } from 'typeorm';
import { BoxQuoteService } from '../box-quote/box-quote.service';
import { Box } from '../boxes/entities/box.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import type { Product } from '../catalog/entities/product.entity';
import { prepareTestDatabase } from '../testing/test-database';
import { CartService } from './cart.service';
import { CartFixtures } from './testing/cart-fixtures';

const guest = { age: 'unknown' } as const;
const adult = { age: 'adult' } as const;

let db: DataSource;
let carts: CartService;
let quotes: BoxQuoteService;
let make: CartFixtures;
let drinks: Product;
let snacks: Product;
let games: Product;
let essentials: Product;
let beer: Product;

beforeAll(async () => {
  db = await prepareTestDatabase();
  carts = new CartService(db.manager);
  quotes = new BoxQuoteService(db.manager);
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  snacks = await make.productOf(BoxGroup.SNACKS);
  games = await make.productOf(BoxGroup.GAMES);
  essentials = await make.productOf(BoxGroup.ESSENTIALS);
  beer = await make.productOf(BoxGroup.DRINKS, true);
}, 60_000);

afterAll(() => db?.destroy());

const EMPTY = {
  boxes: [],
  items: [],
  totals: { regularTotal: 0, discount: 0, finalTotal: 0, itemCount: 0 },
};

describe('reading the cart (persistent-cart AC2, AC3, AC8, T6)', () => {
  it('a guest without a cookie has an empty cart', async () => {
    expect(await carts.read(null, guest)).toEqual(EMPTY);
  });

  it('a token without a cart is an empty cart', async () => {
    expect(await carts.read({ guestTokenHash: 'f'.repeat(64) }, guest)).toEqual(
      EMPTY,
    );
  });

  describe('loose items', () => {
    it('are priced now, from the catalog, with their product and size', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { price: 1200, inStock: 10 });
      const line = await make.loose(cart, size, 2);
      await db.manager.update(ProductVariant, { id: size.id }, { price: 1500 });

      const view = await carts.read({ guestTokenHash: hash }, guest);
      expect(view.items).toEqual([
        expect.objectContaining({
          id: line.id,
          variantId: size.id,
          productId: drinks.id,
          productUrlName: drinks.urlName,
          productName: drinks.name,
          variant: expect.objectContaining({ id: size.id, price: 1500 }),
          unitPrice: 1500,
          quantity: 2,
          lineTotal: 3000,
          maxQuantity: 10,
          issue: null,
        }),
      ]);
      expect(view.totals).toEqual({
        regularTotal: 3000,
        discount: 0,
        finalTotal: 3000,
        itemCount: 2,
      });
    });

    it('keep their place in the order they were added', async () => {
      const { cart, hash } = await make.guestCart();
      const first = await make.loose(cart, await make.size(snacks));
      const second = await make.loose(cart, await make.size(drinks));
      const view = await carts.read({ guestTokenHash: hash }, guest);
      expect(view.items.map((item) => item.id)).toEqual([first.id, second.id]);
    });

    it.each([
      [
        'off sale',
        { isForSale: false },
        1,
        { code: CartIssueCode.UNAVAILABLE },
        0,
      ],
      ['sold out', { inStock: 0 }, 1, { code: CartIssueCode.OUT_OF_STOCK }, 0],
      [
        'with less in stock than the line',
        { inStock: 2 },
        3,
        { code: CartIssueCode.LOW_STOCK, available: 2 },
        2,
      ],
    ])(
      'a size %s is flagged, shown and left out of the totals',
      async (_case, fields, quantity, issue, maxQuantity) => {
        const { cart, hash } = await make.guestCart();
        await make.loose(cart, await make.size(drinks, fields), quantity);
        const fine = await make.size(snacks, { price: 700 });
        await make.loose(cart, fine, 1);

        const view = await carts.read({ guestTokenHash: hash }, guest);
        expect(view.items[0]).toMatchObject({ issue, maxQuantity, quantity });
        expect(view.items[1]).toMatchObject({ issue: null });
        expect(view.totals).toMatchObject({
          regularTotal: 700,
          finalTotal: 700,
          itemCount: quantity + 1,
        });
      },
    );

    it('an 18+ size is a hidden needs-age line without an 18+ answer, a full one with it', async () => {
      const { cart, hash } = await make.guestCart();
      const lager = await make.size(beer, { price: 2000 });
      const line = await make.loose(cart, lager, 2);

      const hidden = await carts.read({ guestTokenHash: hash }, guest);
      expect(hidden.items).toEqual([
        {
          id: line.id,
          variantId: lager.id,
          quantity: 2,
          issue: { code: CartIssueCode.NEEDS_AGE },
        },
      ]);
      expect(isHiddenCartItem(hidden.items[0])).toBe(true);
      expect(hidden.totals).toMatchObject({ regularTotal: 0, itemCount: 2 });

      const shown = await carts.read({ guestTokenHash: hash }, adult);
      expect(shown.items[0]).toMatchObject({
        productName: beer.name,
        lineTotal: 4000,
        issue: null,
      });
      expect(shown.totals.regularTotal).toBe(4000);
    });

    it('may grow only to the stock less what the cart’s boxes take', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { inStock: 10 });
      await make.box(cart, [[size, 4]]);
      await make.loose(cart, size, 3);
      const view = await carts.read({ guestTokenHash: hash }, guest);
      expect(view.items[0]).toMatchObject({ maxQuantity: 6, issue: null });
    });

    it('over what the boxes leave is low stock', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { inStock: 10 });
      await make.box(cart, [[size, 8]]);
      await make.loose(cart, size, 3);
      const view = await carts.read({ guestTokenHash: hash }, guest);
      expect(view.items[0]).toMatchObject({
        maxQuantity: 2,
        issue: { code: CartIssueCode.LOW_STOCK, available: 2 },
      });
    });
    // covers persistent-cart AC3 — review: "low stock, 0 available" is out of stock
    it('nothing left after the boxes is out of stock', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { inStock: 4 });
      await make.box(cart, [[size, 4]]);
      await make.loose(cart, size, 2);
      const view = await carts.read({ guestTokenHash: hash }, guest);
      expect(view.items[0]).toMatchObject({
        maxQuantity: 0,
        issue: { code: CartIssueCode.OUT_OF_STOCK },
      });
    });
  });

  describe('boxes', () => {
    async function fullBoxSizes() {
      return [
        await make.size(drinks, { price: 10000 }),
        await make.size(snacks, { price: 10000 }),
        await make.size(games, { price: 10000 }),
        await make.size(essentials, { price: 5000 }),
      ];
    }

    it('are priced exactly as POST /box-quote prices the same lines', async () => {
      const { cart, hash } = await make.guestCart();
      const sizes = await fullBoxSizes();
      const box = await make.box(
        cart,
        sizes.map((size) => [size, 1]),
        { participants: 8 },
      );
      const quote = await quotes.quote(guest, {
        lines: sizes.map((size) => ({ variantId: size.id, packages: 1 })),
      });

      const [view] = (await carts.read({ guestTokenHash: hash }, guest)).boxes;
      expect(view).toEqual({
        id: box.id,
        readyMade: null,
        participants: 8,
        items: quote.lines,
        regularTotal: quote.regularTotal,
        discountRate: quote.price.percent,
        finalTotal: quote.price.finalPrice,
        isFull: true,
        issues: [],
      });
      expect(view.discountRate).toBe(12);
    });

    it('add their discount to the cart totals and count one each', async () => {
      const { cart, hash } = await make.guestCart();
      await make.box(
        cart,
        (await fullBoxSizes()).map((size) => [size, 1]),
      );
      await make.loose(cart, await make.size(drinks, { price: 500 }), 2);
      expect(
        (await carts.read({ guestTokenHash: hash }, guest)).totals,
      ).toEqual({
        regularTotal: 35000 + 1000,
        discount: 4200,
        finalTotal: 30800 + 1000,
        itemCount: 3,
      });
    });

    // decision 2026-12-07: a box with an issue keeps its discount; the issue
    // is flagged and checkout is what waits until it is fixed
    it('a box with a size off sale is flagged, keeps the size and its discount, and charges only what can be sold', async () => {
      const { cart, hash } = await make.guestCart();
      const sizes = await fullBoxSizes();
      const extra = await make.size(snacks, { price: 3000, isForSale: false });
      await make.box(cart, [
        ...sizes.map((s): [ProductVariant, number] => [s, 1]),
        [extra, 1],
      ]);

      const [view] = (await carts.read({ guestTokenHash: hash }, guest)).boxes;
      expect(view.issues).toEqual([
        { variantId: extra.id, code: CartIssueCode.UNAVAILABLE },
      ]);
      expect(view.items.map((item) => item.variant.id)).toEqual(
        [...sizes, extra].map((size) => size.id),
      );
      expect(view).toMatchObject({
        regularTotal: 35000,
        discountRate: 12,
        finalTotal: 30800,
        isFull: true,
      });
    });

    it('stays full when the size with the issue is the only one of its group', async () => {
      const { cart, hash } = await make.guestCart();
      const [drink, snack, game] = await fullBoxSizes();
      const cups = await make.size(essentials, { price: 5000, inStock: 0 });
      await make.box(cart, [
        [drink, 1],
        [snack, 1],
        [game, 1],
        [cups, 1],
      ]);

      const [view] = (await carts.read({ guestTokenHash: hash }, guest)).boxes;
      expect(view.issues).toEqual([
        { variantId: cups.id, code: CartIssueCode.OUT_OF_STOCK },
      ]);
      expect(view).toMatchObject({
        regularTotal: 30000,
        discountRate: 12,
        finalTotal: 26400,
        isFull: true,
      });
    });

    it('flags stock per size: out of stock and low stock', async () => {
      const { cart, hash } = await make.guestCart();
      const gone = await make.size(drinks, { inStock: 0 });
      const few = await make.size(snacks, { inStock: 2 });
      await make.box(cart, [
        [gone, 1],
        [few, 5],
      ]);
      const [view] = (await carts.read({ guestTokenHash: hash }, guest)).boxes;
      expect(view.issues).toEqual([
        { variantId: gone.id, code: CartIssueCode.OUT_OF_STOCK },
        { variantId: few.id, code: CartIssueCode.LOW_STOCK, available: 2 },
      ]);
      expect(view.regularTotal).toBe(0);
    });

    // covers persistent-cart AC3, AC4 — review: boxes were each checked
    // against the whole stock, so two boxes could hold more than there is
    it('checks boxes against the stock in the order they were added, then loose lines get what is left', async () => {
      const { cart, hash } = await make.guestCart();
      const size = await make.size(drinks, { price: 1000, inStock: 5 });
      const other = await make.size(snacks, { price: 2000 });
      await make.box(cart, [[size, 3]]);
      await make.box(cart, [
        [size, 3],
        [other, 1],
      ]);
      await make.box(cart, [[size, 1]]);
      await make.loose(cart, size, 1);

      const view = await carts.read({ guestTokenHash: hash }, guest);
      const [first, second, third] = view.boxes;
      expect(first.issues).toEqual([]);
      expect(first.regularTotal).toBe(3000);
      expect(second.issues).toEqual([
        { variantId: size.id, code: CartIssueCode.LOW_STOCK, available: 2 },
      ]);
      expect(second.regularTotal).toBe(2000);
      expect(third.issues).toEqual([
        { variantId: size.id, code: CartIssueCode.OUT_OF_STOCK },
      ]);
      expect(view.items[0]).toMatchObject({
        maxQuantity: 0,
        issue: { code: CartIssueCode.OUT_OF_STOCK },
      });
      expect(view.totals.regularTotal).toBe(5000);
    });

    it('an 18+ size in a box is needs-age and not sent without an 18+ answer', async () => {
      const { cart, hash } = await make.guestCart();
      const lager = await make.size(beer);
      const cola = await make.size(drinks);
      await make.box(cart, [
        [lager, 1],
        [cola, 1],
      ]);
      const [view] = (await carts.read({ guestTokenHash: hash }, guest)).boxes;
      expect(view.issues).toEqual([
        { variantId: lager.id, code: CartIssueCode.NEEDS_AGE },
      ]);
      expect(view.items.map((item) => item.variant.id)).toEqual([cola.id]);
    });

    it('a ready-made box shows its title and picture, and still prices once deactivated', async () => {
      const { cart, hash } = await make.guestCart();
      const ready = await db.manager.findOneByOrFail(Box, {
        urlName: 'friends-night',
      });
      const cola = await make.size(drinks, { price: 900 });
      await make.box(cart, [[cola, 1]], { boxId: ready.id });

      const [active] = (await carts.read({ guestTokenHash: hash }, guest))
        .boxes;
      expect(active).toMatchObject({
        readyMade: {
          urlName: 'friends-night',
          title: ready.title,
          imagePath: ready.imagePath,
        },
        issues: [],
        regularTotal: 900,
      });

      await db.manager.update(Box, { id: ready.id }, { isActive: false });
      try {
        const [inactive] = (await carts.read({ guestTokenHash: hash }, guest))
          .boxes;
        expect(inactive).toMatchObject({
          issues: [{ variantId: null, code: CartIssueCode.UNAVAILABLE }],
          regularTotal: 900,
        });
      } finally {
        await db.manager.update(Box, { id: ready.id }, { isActive: true });
      }
    });

    it('keep the order they were added in', async () => {
      const { cart, hash } = await make.guestCart();
      const first = await make.box(cart, [[await make.size(drinks), 1]]);
      const second = await make.box(cart, [[await make.size(drinks), 1]]);
      const view = await carts.read({ guestTokenHash: hash }, guest);
      expect(view.boxes.map((box) => box.id)).toEqual([first.id, second.id]);
    });
  });

  describe('expiry', () => {
    it('a guest cart untouched for 30 days is gone', async () => {
      const { cart, hash } = await make.guestCart();
      await make.loose(cart, await make.size(drinks));
      await make.touchedDaysAgo(cart, 29);
      expect(
        (await carts.read({ guestTokenHash: hash }, guest)).items,
      ).toHaveLength(1);
      await make.touchedDaysAgo(cart, 31);
      expect(await carts.read({ guestTokenHash: hash }, guest)).toEqual(EMPTY);
    });

    it('a customer’s cart never expires', async () => {
      const { cart, userId } = await make.userCart();
      await make.loose(cart, await make.size(drinks));
      await make.touchedDaysAgo(cart, 400);
      expect((await carts.read({ userId }, guest)).items).toHaveLength(1);
    });
  });

  it('reaches only its own cart', async () => {
    const mine = await make.guestCart();
    const theirs = await make.guestCart();
    await make.loose(theirs.cart, await make.size(drinks));
    expect(await carts.read({ guestTokenHash: mine.hash }, guest)).toEqual(
      EMPTY,
    );
  });
});
