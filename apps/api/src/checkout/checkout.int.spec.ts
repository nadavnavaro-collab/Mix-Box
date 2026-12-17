import {
  BoxGroup,
  CartIssueCode,
  CheckoutBlockerCode,
} from '@mixbox/contracts';
import type { DataSource } from 'typeorm';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import type { Product } from '../catalog/entities/product.entity';
import { CartService } from '../cart/cart.service';
import { Cart } from '../cart/entities/cart.entity';
import { CartFixtures } from '../cart/testing/cart-fixtures';
import { prepareTestDatabase } from '../testing/test-database';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { CheckoutService } from './checkout.service';

const guest = { age: 'unknown' } as const;
const adult = { age: 'adult' } as const;

let db: DataSource;
let checkout: CheckoutService;
let carts: CartService;
let make: CartFixtures;
let drinks: Product;
let beer: Product;

beforeAll(async () => {
  db = await prepareTestDatabase();
  checkout = new CheckoutService(db.manager, new UsersService(db.manager));
  carts = new CartService(db.manager);
  make = new CartFixtures(db);
  drinks = await make.productOf(BoxGroup.DRINKS);
  beer = await make.productOf(BoxGroup.DRINKS, true);
}, 60_000);

afterAll(() => db?.destroy());

const nothingShown = { shownTotal: 0, shownLines: [] };

describe('POST /checkout/validate (checkout-order-history AC3, T4)', () => {
  it('answers the cart exactly as the cart reads it, with no change when nothing moved', async () => {
    const { cart, userId } = await make.userCart();
    const size = await make.size(drinks, { price: 1200 });
    const line = await make.loose(cart, size, 2);

    const answer = await checkout.validate(userId, guest, {
      shownTotal: 2400,
      shownLines: [{ id: `item:${line.id}`, price: 2400 }],
    });
    expect(answer.cart).toEqual(await carts.read({ userId }, guest));
    expect(answer.changes).toEqual([]);
    expect(answer.blockers).toEqual([]);
    expect(answer.canCheckout).toBe(true);
  });

  it('reports a price that changed since the page showed it (S4)', async () => {
    const { cart, userId } = await make.userCart();
    const size = await make.size(drinks, { price: 1200 });
    const line = await make.loose(cart, size, 2);
    await db.manager.update(ProductVariant, { id: size.id }, { price: 1300 });

    const answer = await checkout.validate(userId, guest, {
      shownTotal: 2400,
      shownLines: [{ id: `item:${line.id}`, price: 2400 }],
    });
    expect(answer.changes).toEqual([
      { id: `item:${line.id}`, was: 2400, now: 2600 },
      { id: 'total', was: 2400, now: 2600 },
    ]);
    expect(answer.canCheckout).toBe(true);
  });

  it('a size that went off sale or out of stock holds checkout back and says which line (S4)', async () => {
    const { cart, userId } = await make.userCart();
    const offSale = await make.size(drinks, { isForSale: false });
    const soldOut = await make.size(drinks, { inStock: 0 });
    const fine = await make.size(drinks);
    const a = await make.loose(cart, offSale);
    const b = await make.loose(cart, soldOut);
    await make.loose(cart, fine);
    const box = await make.box(cart, [
      [await make.size(drinks, { inStock: 1 }), 2],
    ]);

    const answer = await checkout.validate(userId, guest, nothingShown);
    expect(answer.blockers).toEqual([
      { code: CheckoutBlockerCode.LINE_ISSUE, id: `box:${box.id}` },
      { code: CheckoutBlockerCode.LINE_ISSUE, id: `item:${a.id}` },
      { code: CheckoutBlockerCode.LINE_ISSUE, id: `item:${b.id}` },
    ]);
    expect(answer.canCheckout).toBe(false);
  });

  it('applies the age rule of this browser: alcohol without the 18+ answer holds checkout back', async () => {
    const { cart, userId } = await make.userCart();
    const line = await make.loose(cart, await make.size(beer));

    const asGuest = await checkout.validate(userId, guest, nothingShown);
    expect(asGuest.cart.items[0].issue).toEqual({
      code: CartIssueCode.NEEDS_AGE,
    });
    expect(asGuest.blockers).toEqual([
      { code: CheckoutBlockerCode.LINE_ISSUE, id: `item:${line.id}` },
    ]);
    expect(
      (await checkout.validate(userId, adult, nothingShown)).canCheckout,
    ).toBe(true);
  });

  it('a customer without a cart, or with an empty one, can’t check out', async () => {
    const userId = await make.userId();
    expect(
      (await checkout.validate(userId, guest, nothingShown)).blockers,
    ).toEqual([{ code: CheckoutBlockerCode.EMPTY_CART }]);
    const { userId: withEmpty } = await make.userCart();
    expect(
      (await checkout.validate(withEmpty, guest, nothingShown)).canCheckout,
    ).toBe(false);
  });

  it('previews pickup and delivery on the final total (S18)', async () => {
    const { cart, userId } = await make.userCart();
    await make.loose(cart, await make.size(drinks, { price: 20000 }), 2);

    const at400 = await checkout.validate(userId, guest, nothingShown);
    expect(at400.fulfillment).toMatchObject({
      pickup: { fee: 0, total: 40000 },
      delivery: { fee: 3000, total: 43000 },
    });
    await make.loose(cart, await make.size(drinks, { price: 1 }));
    expect(
      (await checkout.validate(userId, guest, nothingShown)).fulfillment
        .delivery,
    ).toEqual({ fee: 0, total: 40001 });
  });

  it('gives the profile’s phone, address and consent to prefill the form (S10)', async () => {
    const userId = await make.userId();
    expect(
      (await checkout.validate(userId, guest, nothingShown)).contact,
    ).toEqual({
      phone: null,
      address: null,
      marketingConsent: false,
    });
    await db.manager.update(
      User,
      { id: userId },
      {
        phone: '0521234567',
        city: 'חיפה',
        street: 'הנביאים',
        buildingNumber: '12א',
        marketingConsent: true,
      },
    );
    expect(
      (await checkout.validate(userId, guest, nothingShown)).contact,
    ).toEqual({
      phone: '0521234567',
      address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' },
      marketingConsent: true,
    });
  });

  it('writes nothing', async () => {
    const { cart, userId } = await make.userCart();
    await make.loose(cart, await make.size(drinks));
    const before = await db.manager.findOneByOrFail(Cart, { id: cart.id });
    await checkout.validate(userId, guest, nothingShown);
    expect(await db.manager.findOneByOrFail(Cart, { id: cart.id })).toEqual(
      before,
    );
  });
});
