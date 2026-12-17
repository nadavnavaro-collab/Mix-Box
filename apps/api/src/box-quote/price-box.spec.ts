import { BoxGroup } from '@mixbox/contracts';
import { product, variant } from '../catalog/catalog.fixtures';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';
import { priceBox } from './price-lines';

function size(
  id: number,
  group: BoxGroup,
  price: number,
  fields: Partial<ProductVariant> = {},
): ProductVariant {
  const p = product({ id, urlName: `p-${id}`, name: `מוצר ${id}` });
  p.subcategory.category.boxGroup = group;
  return Object.assign(variant({ id: id * 10, price, ...fields }), {
    product: p,
  });
}

const COLA = size(1, BoxGroup.DRINKS, 10000);
const CHIPS = size(2, BoxGroup.SNACKS, 10000);
const GAME = size(3, BoxGroup.GAMES, 10000);
const ICE = size(4, BoxGroup.ESSENTIALS, 5000, { inStock: 2 });
const OFF_SALE = size(5, BoxGroup.SNACKS, 3000, { isForSale: false });
const SOLD_OUT = size(6, BoxGroup.SNACKS, 3000, { inStock: 0 });
const ALL = [COLA, CHIPS, GAME, ICE, OFF_SALE, SOLD_OUT];
const NOT_EXCUSED = { essentialsUnavailable: false };

const line = (v: ProductVariant | number, packages = 1) => ({
  variantId: typeof v === 'number' ? v : v.id,
  packages,
});

describe('priceBox: one pricing core for box-quote and the cart (persistent-cart AC6, T1)', () => {
  it('a clean box has no issues and the same quote the editor gets', () => {
    const { quote, issues } = priceBox(
      [line(COLA), line(CHIPS), line(GAME), line(ICE)],
      ALL,
      NOT_EXCUSED,
    );
    expect(issues).toEqual([]);
    expect(quote).toMatchObject({
      full: true,
      regularTotal: 35000,
      price: { percent: 12, finalPrice: 30800 },
    });
  });

  it('never throws: each problem is an issue naming its line', () => {
    const { issues } = priceBox(
      [
        line(COLA),
        line(OFF_SALE),
        line(99),
        line(ICE, 3),
        line(SOLD_OUT),
        line(COLA, 2),
      ],
      ALL,
      NOT_EXCUSED,
    );
    expect(issues).toEqual([
      { index: 1, variantId: 50, kind: 'OFF_SALE' },
      { index: 2, variantId: 99, kind: 'MISSING' },
      { index: 3, variantId: 40, kind: 'OVER_STOCK', available: 2 },
      { index: 4, variantId: 60, kind: 'OVER_STOCK', available: 0 },
      { index: 5, variantId: 10, kind: 'DUPLICATE' },
    ]);
  });

  it('prices only the lines without an issue', () => {
    const { quote } = priceBox(
      [line(COLA), line(CHIPS), line(GAME), line(ICE, 3), line(99)],
      ALL,
      NOT_EXCUSED,
    );
    expect(quote.lines.map((item) => item.variant.id)).toEqual([10, 20, 30]);
    expect(quote).toMatchObject({ regularTotal: 30000, full: false });
  });

  it('keeps the first of a size twice and flags the repeat', () => {
    const { quote, issues } = priceBox(
      [line(COLA), line(COLA, 3)],
      ALL,
      NOT_EXCUSED,
    );
    expect(quote.lines).toHaveLength(1);
    expect(quote.lines[0].packages).toBe(1);
    expect(issues).toEqual([{ index: 1, variantId: 10, kind: 'DUPLICATE' }]);
  });

  it('an empty box has no issues and costs nothing', () => {
    expect(priceBox([], [], NOT_EXCUSED)).toMatchObject({
      issues: [],
      quote: { lines: [], regularTotal: 0, full: false },
    });
  });
});
