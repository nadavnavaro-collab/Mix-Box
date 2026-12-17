import { BoxGroup } from '@mixbox/contracts';
import { BadRequestException } from '@nestjs/common';
import { image, product, variant } from '../catalog/catalog.fixtures';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';
import { priceLines } from './price-lines';

/** One size (id = product id × 10) of a product in the given group. */
function size(
  id: number,
  group: BoxGroup,
  price: number,
  inStock = 10,
): ProductVariant {
  const p = product({ id, urlName: `p-${id}`, name: `מוצר ${id}` });
  p.subcategory.category.boxGroup = group;
  const v = variant({ id: id * 10, price, inStock });
  return Object.assign(v, { product: p });
}

const COLA = size(1, BoxGroup.DRINKS, 10000);
const CHIPS = size(2, BoxGroup.SNACKS, 10000);
const GAME = size(3, BoxGroup.GAMES, 10000);
const ICE = size(4, BoxGroup.ESSENTIALS, 5000, 2);
const ALL = [COLA, CHIPS, GAME, ICE];
const NOT_EXCUSED = { essentialsUnavailable: false };

const line = (v: ProductVariant, packages = 1) => ({
  variantId: v.id,
  packages,
});

describe('priceLines', () => {
  it('prices each line with its size, group and picture, in request order', () => {
    const quote = priceLines(
      { lines: [line(GAME), line(COLA, 2)] },
      ALL,
      NOT_EXCUSED,
    );
    expect(quote.lines).toEqual([
      expect.objectContaining({
        productId: 3,
        group: 'GAMES',
        packages: 1,
        total: 10000,
      }),
      expect.objectContaining({
        productId: 1,
        productUrlName: 'p-1',
        group: 'DRINKS',
        variant: expect.objectContaining({ id: 10, inStock: 10 }),
        image: expect.objectContaining({ path: '/products/cola.jpg' }),
        packages: 2,
        total: 20000,
      }),
    ]);
  });

  it('discounts a full box by its tier: 350 ₪ → 12%, 308 ₪', () => {
    const quote = priceLines(
      { lines: [line(COLA), line(CHIPS), line(GAME), line(ICE)] },
      ALL,
      NOT_EXCUSED,
    );
    expect(quote).toMatchObject({
      groups: ['DRINKS', 'SNACKS', 'GAMES', 'ESSENTIALS'],
      full: true,
      regularTotal: 35000,
      price: {
        percent: 12,
        discount: 4200,
        finalPrice: 30800,
        next: { percent: 15 },
      },
    });
  });

  it('gives no discount when a core group is missing', () => {
    const quote = priceLines(
      { lines: [line(COLA), line(CHIPS), line(ICE)] },
      ALL,
      NOT_EXCUSED,
    );
    expect(quote).toMatchObject({
      full: false,
      price: { percent: 0, discount: 0, finalPrice: 25000, next: null },
    });
  });

  it('excuses the essentials only when the recipe’s are all sold out', () => {
    const noEssentials = { lines: [line(COLA), line(CHIPS), line(GAME)] };
    expect(priceLines(noEssentials, ALL, NOT_EXCUSED).full).toBe(false);
    expect(
      priceLines(noEssentials, ALL, { essentialsUnavailable: true }).full,
    ).toBe(true);
  });

  it('the napkins case: removing an in-stock essential loses the discount', () => {
    // cups sold out but napkins in stock, so the recipe's essentials are not all out
    const napkinsRemoved = { lines: [line(COLA), line(CHIPS), line(GAME)] };
    expect(priceLines(napkinsRemoved, ALL, NOT_EXCUSED).price.percent).toBe(0);
  });

  it('prices an empty box at nothing, with no discount', () => {
    expect(priceLines({ lines: [] }, [], NOT_EXCUSED)).toMatchObject({
      lines: [],
      groups: [],
      full: false,
      regularTotal: 0,
      price: { percent: 0, finalPrice: 0 },
    });
  });

  it('uses the size’s own picture before the product’s', () => {
    const own = Object.assign(size(5, BoxGroup.DRINKS, 900), {
      images: [image('/products/cola-can.jpg')],
    });
    const [priced] = priceLines(
      { lines: [line(own)] },
      [own],
      NOT_EXCUSED,
    ).lines;
    expect(priced.image?.path).toBe('/products/cola-can.jpg');
  });

  it.each([
    [
      'a size not for sale or hidden from the viewer',
      [line(COLA), { variantId: 99, packages: 1 }],
      'lines[1]: size 99 is not available',
    ],
    [
      'more than the stock',
      [line(ICE, 3)],
      'lines[0]: only 2 of size 40 in stock',
    ],
    [
      'the same size twice',
      [line(COLA), line(GAME), line(COLA)],
      'lines[2]: size 10 is already in the box',
    ],
  ])('refuses %s with a 400 naming the line', (_case, lines, message) => {
    expect(() => priceLines({ lines }, ALL, NOT_EXCUSED)).toThrow(
      new BadRequestException(message),
    );
  });
});
