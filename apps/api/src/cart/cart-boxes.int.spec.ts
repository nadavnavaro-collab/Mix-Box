import {
  BoxGroup,
  CartErrorCode,
  type CartBoxRequest,
  MAX_CART_BOXES,
} from '@mixbox/contracts';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource } from 'typeorm';
import * as boxQuoteModule from '../box-quote/box-quote.service';
import { BoxQuoteService } from '../box-quote/box-quote.service';
import { Box } from '../boxes/entities/box.entity';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';
import type { Product } from '../catalog/entities/product.entity';
import { prepareTestDatabase } from '../testing/test-database';
import { CartService } from './cart.service';
import { CartBox } from './entities/cart-box.entity';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';
import { CartFixtures } from './testing/cart-fixtures';

const guest = { age: 'unknown' } as const;

let db: DataSource;
let carts: CartService;
let quotes: BoxQuoteService;
let make: CartFixtures;
let drinks: Product;
let snacks: Product;
let beer: Product;
let readyMade: Box;
let fixed: Box;

beforeAll(async () => {
  db = await prepareTestDatabase();
  carts = new CartService(db.manager);
  quotes = new BoxQuoteService(db.manager);
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  snacks = await make.productOf(BoxGroup.SNACKS);
  beer = await make.productOf(BoxGroup.DRINKS, true);
  readyMade = await db.manager.findOneByOrFail(Box, {
    urlName: 'friends-night',
  });
  fixed = await db.manager.findOneByOrFail(Box, { urlName: 'date-night' });
}, 60_000);

afterAll(() => db?.destroy());

async function failure(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  return error as HttpException;
}

const request = (
  lines: [ProductVariant, number][],
  extra: Partial<CartBoxRequest> = {},
): CartBoxRequest => ({
  participants: 6,
  lines: lines.map(([variant, packages]) => ({
    variantId: variant.id,
    packages,
  })),
  ...extra,
});

/** The 400 box-quote answers for the same request, or null when it prices it. */
async function quoteRefusal(viewer: typeof guest, body: CartBoxRequest) {
  return quotes
    .quote(viewer, { boxUrlName: body.boxUrlName, lines: body.lines })
    .then(
      () => null,
      (e: unknown) => e,
    );
}

describe('boxes in the cart (persistent-cart AC5, T8)', () => {
  describe('add', () => {
    it('stores what the editor priced and answers with the cart', async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks, { price: 900 });
      const chips = await make.size(snacks, { price: 700 });
      const view = await carts.addBox(
        { guestTokenHash: hash },
        guest,
        request(
          [
            [cola, 2],
            [chips, 1],
          ],
          { boxUrlName: 'friends-night', participants: 8 },
        ),
      );
      expect(view.boxes).toEqual([
        expect.objectContaining({
          readyMade: expect.objectContaining({ urlName: 'friends-night' }),
          participants: 8,
          regularTotal: 2500,
          issues: [],
        }),
      ]);
      const [row] = await db.manager.findBy(CartBox, { cartId: cart.id });
      expect(row).toMatchObject({ boxId: readyMade.id, participants: 8 });
      expect(
        await db.manager.find(CartItem, {
          where: { cartBoxId: row.id },
          order: { id: 'ASC' },
        }),
      ).toMatchObject([
        { variantId: cola.id, quantity: 2 },
        { variantId: chips.id, quantity: 1 },
      ]);
    });

    it('a box built from scratch has no ready-made box', async () => {
      const { hash } = await make.guestCart();
      const view = await carts.addBox(
        { guestTokenHash: hash },
        guest,
        request([[await make.size(drinks), 1]]),
      );
      expect(view.boxes[0].readyMade).toBeNull();
    });

    it('two of the same box are two boxes', async () => {
      const { cart, hash } = await make.guestCart();
      const body = request([[await make.size(drinks), 1]]);
      await carts.addBox({ guestTokenHash: hash }, guest, body);
      const view = await carts.addBox({ guestTokenHash: hash }, guest, body);
      expect(view.boxes).toHaveLength(2);
      expect(await db.manager.countBy(CartBox, { cartId: cart.id })).toBe(2);
    });

    it.each([
      [
        'a size twice',
        async () => {
          const cola = await make.size(drinks);
          return request([
            [cola, 1],
            [cola, 1],
          ]);
        },
      ],
      [
        'a size off sale',
        async () =>
          request([[await make.size(drinks, { isForSale: false }), 1]]),
      ],
      [
        'an 18+ size without the 18+ answer',
        async () => request([[await make.size(beer), 1]]),
      ],
      [
        'more of a size than its stock',
        async () => request([[await make.size(drinks, { inStock: 2 }), 3]]),
      ],
      [
        'an unknown ready-made box',
        async () =>
          request([[await make.size(drinks), 1]], {
            boxUrlName: 'no-such-box',
          }),
      ],
    ])('refuses %s with exactly box-quote’s 400', async (_case, build) => {
      const body = await build();
      const expected = await quoteRefusal(guest, body);
      expect(expected).toBeInstanceOf(BadRequestException);
      const hash = 'a'.repeat(64);
      expect(
        await failure(carts.addBox({ guestTokenHash: hash }, guest, body)),
      ).toEqual(expected);
      expect(await db.manager.countBy(Cart, { guestTokenHash: hash })).toBe(0);
    });

    it('refuses a deactivated ready-made box, as box-quote does', async () => {
      await db.manager.update(Box, { id: readyMade.id }, { isActive: false });
      try {
        const error = await failure(
          carts.addBox(
            { guestTokenHash: 'b'.repeat(64) },
            guest,
            request([[await make.size(drinks), 1]], {
              boxUrlName: 'friends-night',
            }),
          ),
        );
        expect(error).toEqual(
          new BadRequestException('boxUrlName: box "friends-night" not found'),
        );
      } finally {
        await db.manager.update(Box, { id: readyMade.id }, { isActive: true });
      }
    });

    // covers persistent-cart AC5 — review: a box deactivated between the
    // quote and the insert was a 500
    it('a box deactivated right after its quote is the same 400, not a 500', async () => {
      const original = boxQuoteModule.quoteBox;
      const spy = jest
        .spyOn(boxQuoteModule, 'quoteBox')
        .mockImplementation(async (...args) => {
          const quote = await original(...args);
          await db.manager.update(
            Box,
            { id: readyMade.id },
            { isActive: false },
          );
          return quote;
        });
      try {
        const { hash } = await make.guestCart();
        const error = await failure(
          carts.addBox(
            { guestTokenHash: hash },
            guest,
            request([[await make.size(drinks), 1]], {
              boxUrlName: 'friends-night',
            }),
          ),
        );
        expect(error).toEqual(
          new BadRequestException('boxUrlName: box "friends-night" not found'),
        );
      } finally {
        spy.mockRestore();
        await db.manager.update(Box, { id: readyMade.id }, { isActive: true });
      }
    });

    it('a box for a fixed count takes only that count', async () => {
      const { hash } = await make.guestCart();
      const body = request([[await make.size(drinks), 1]], {
        boxUrlName: fixed.urlName,
        participants: (fixed.fixedParticipants ?? 0) + 2,
      });
      expect(
        await failure(carts.addBox({ guestTokenHash: hash }, guest, body)),
      ).toEqual(
        new BadRequestException(
          `participants: box "${fixed.urlName}" is for exactly ${fixed.fixedParticipants}`,
        ),
      );
      await carts.addBox({ guestTokenHash: hash }, guest, {
        ...body,
        participants: fixed.fixedParticipants ?? 2,
      });
    });

    it('sums the size over the whole cart: 409 STOCK_EXCEEDED naming the size', async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks, { inStock: 10 });
      await make.loose(cart, cola, 4);
      await make.box(cart, [[cola, 3]]);
      const error = await failure(
        carts.addBox({ guestTokenHash: hash }, guest, request([[cola, 4]])),
      );
      expect(error.getStatus()).toBe(409);
      expect(error.getResponse()).toMatchObject({
        code: CartErrorCode.STOCK_EXCEEDED,
        variantId: cola.id,
        available: 3,
      });
    });

    it(`holds at most ${MAX_CART_BOXES} boxes: 409 TOO_MANY_BOXES`, async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks, { inStock: 100 });
      for (let i = 0; i < MAX_CART_BOXES; i++)
        await make.box(cart, [[cola, 1]]);
      const error = await failure(
        carts.addBox({ guestTokenHash: hash }, guest, request([[cola, 1]])),
      );
      expect(error.getStatus()).toBe(409);
      expect(error.getResponse()).toMatchObject({
        code: CartErrorCode.TOO_MANY_BOXES,
      });
    });
  });

  describe('replace', () => {
    it('replaces the participants and every item in one go, keeping its place', async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks);
      const chips = await make.size(snacks);
      const first = await make.box(cart, [[cola, 1]], { boxId: readyMade.id });
      const second = await make.box(cart, [[cola, 1]]);

      const view = await carts.replaceBox(
        { guestTokenHash: hash },
        guest,
        first.id,
        request([[chips, 2]], { participants: 10 }),
      );
      expect(view.boxes.map((box) => box.id)).toEqual([first.id, second.id]);
      expect(view.boxes[0]).toMatchObject({
        readyMade: null,
        participants: 10,
      });
      expect(
        await db.manager.findBy(CartItem, { cartBoxId: first.id }),
      ).toMatchObject([{ variantId: chips.id, quantity: 2 }]);
    });

    it('counts the box’s own old items out of the stock check', async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks, { inStock: 5 });
      const box = await make.box(cart, [[cola, 4]]);
      await carts.replaceBox(
        { guestTokenHash: hash },
        guest,
        box.id,
        request([[cola, 5]]),
      );
      expect(
        await db.manager.findBy(CartItem, { cartBoxId: box.id }),
      ).toMatchObject([{ quantity: 5 }]);
    });

    it('a refused replace changes nothing', async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks);
      const box = await make.box(cart, [[cola, 1]], { participants: 4 });
      await failure(
        carts.replaceBox(
          { guestTokenHash: hash },
          guest,
          box.id,
          request([[await make.size(drinks, { inStock: 1 }), 2]], {
            participants: 9,
          }),
        ),
      );
      expect(
        await db.manager.findOneByOrFail(CartBox, { id: box.id }),
      ).toMatchObject({
        participants: 4,
      });
      expect(
        await db.manager.findBy(CartItem, { cartBoxId: box.id }),
      ).toMatchObject([{ variantId: cola.id, quantity: 1 }]);
    });

    it('is 404 for another cart’s box', async () => {
      const mine = await make.guestCart();
      const theirs = await make.guestCart();
      const cola = await make.size(drinks);
      await make.box(mine.cart, [[cola, 1]]);
      const box = await make.box(theirs.cart, [[cola, 1]]);
      expect(
        await failure(
          carts.replaceBox(
            { guestTokenHash: mine.hash },
            guest,
            box.id,
            request([[cola, 2]]),
          ),
        ),
      ).toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('removes the box with its items and leaves the rest', async () => {
      const { cart, hash } = await make.guestCart();
      const cola = await make.size(drinks);
      const keep = await make.loose(cart, cola);
      const box = await make.box(cart, [[cola, 1]]);
      const view = await carts.removeBox(
        { guestTokenHash: hash },
        guest,
        box.id,
      );
      expect(view.boxes).toEqual([]);
      expect(
        await db.manager.findBy(CartItem, { cartId: cart.id }),
      ).toMatchObject([{ id: keep.id }]);
    });

    it('is 404 for another cart’s box, which stays', async () => {
      const mine = await make.guestCart();
      const theirs = await make.guestCart();
      const box = await make.box(theirs.cart, [[await make.size(drinks), 1]]);
      await make.loose(mine.cart, await make.size(drinks));
      expect(
        await failure(
          carts.removeBox({ guestTokenHash: mine.hash }, guest, box.id),
        ),
      ).toBeInstanceOf(NotFoundException);
      expect(await db.manager.existsBy(CartBox, { id: box.id })).toBe(true);
    });
  });
});
