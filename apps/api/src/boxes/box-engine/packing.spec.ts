import { product, size } from './engine.fixtures';
import { packFromStock } from './packing';

const one = (variant: ReturnType<typeof size>, packages: number) => [
  { variant, packages },
];

describe('packFromStock', () => {
  it('rounds spirits up to whole bottles: 1 for 6 people, 2 for 7', () => {
    const spirits = product(1, 'וודקה', [size(700)], { isAlcoholic: true });
    expect(packFromStock(spirits, 699.96)?.[0].packages).toBe(1);
    expect(packFromStock(spirits, 816.62)?.[0].packages).toBe(2);
  });

  it('packs cola for 6 into three 1.5 L bottles and for 7 into four', () => {
    const cola = product(2, 'קולה', [size(1500)]);
    expect(packFromStock(cola, 4500)?.[0].packages).toBe(3);
    expect(packFromStock(cola, 5250)?.[0].packages).toBe(4);
  });

  it('picks the cheapest size that covers the amount', () => {
    // Water for 7: seven 0.5 L bottles cost 24.50, one 6×1.5 L pack 14.90
    const bottle = size(500, { price: 350 });
    const sixPack = size(1500, { itemsPerPack: 6, price: 1490 });
    const water = product(2, 'מים', [bottle, sixPack]);
    expect(packFromStock(water, 3500)).toEqual(one(sixPack, 1));
  });

  it('on the same price, picks the size with less left over', () => {
    const small = size(1000, { price: 1000 });
    const large = size(2000, { price: 1500 });
    const juice = product(2, 'מיץ', [small, large]);
    // 3000 ml: 3 × 1 L or 2 × 2 L both cost 30.00; 1 L leaves nothing over
    expect(packFromStock(juice, 3000)).toEqual(one(small, 3));
  });

  it('on the same price and left-over, keeps the smaller pack', () => {
    const small = size(1000, { price: 1000 });
    const large = size(2000, { price: 2000 });
    const juice = product(2, 'מיץ', [large, small]);
    expect(packFromStock(juice, 4000)).toEqual(one(small, 4));
  });

  it('keeps alcohol in its default bottle, even when a bigger one is cheaper', () => {
    const bottle700 = size(700, { price: 8990 });
    const bottle1000 = size(1000, { price: 11990 });
    const vodka = product(1, 'וודקה', [bottle700, bottle1000], {
      isAlcoholic: true,
    });
    expect(packFromStock(vodka, 816.62)).toEqual(one(bottle700, 2));
  });

  it('uses another single size when the cheapest one is short', () => {
    const short = size(1500, { inStock: 2, price: 890 });
    const other = size(2000, { price: 1090 });
    const cola = product(2, 'קולה', [short, other]);
    expect(packFromStock(cola, 4500)).toEqual(one(other, 3));
  });

  it('packs alcohol in another bottle when its default is short (stock alone, no substitutes)', () => {
    const fewSmall = size(700, { inStock: 1 });
    const big = size(1000);
    const vodka = product(1, 'וודקה', [fewSmall, big], { isAlcoholic: true });
    expect(packFromStock(vodka, 1300)).toEqual(one(big, 2));
  });

  it('combines sizes of the product when no single size has enough stock', () => {
    const bottle700 = size(700, { inStock: 1, price: 8990 });
    const bottle1000 = size(1000, { inStock: 1, price: 11990 });
    const vodka = product(1, 'וודקה', [bottle700, bottle1000], {
      isAlcoholic: true,
    });
    expect(packFromStock(vodka, 1300)).toEqual([
      { variant: bottle700, packages: 1 },
      { variant: bottle1000, packages: 1 },
    ]);
  });

  it('combines at the lowest price, using as few packages as it needs', () => {
    const small = size(500, { inStock: 3, price: 350 });
    const sixPack = size(1500, { itemsPerPack: 6, inStock: 1, price: 1490 });
    const water = product(2, 'מים', [small, sixPack]);
    // 10 L: one 9 L pack + two 0.5 L bottles = 21.90, the cheapest mix
    expect(packFromStock(water, 10000)).toEqual([
      { variant: small, packages: 2 },
      { variant: sixPack, packages: 1 },
    ]);
  });

  it('mixes decimal sizes in whole hundredths, so 0.01 + 0.06 covers 0.07', () => {
    const tiny = size(0.01, { inStock: 1 });
    const small = size(0.06, { inStock: 1 });
    const drops = product(3, 'תמצית', [tiny, small]);
    expect(packFromStock(drops, 0.07)).toEqual([
      { variant: tiny, packages: 1 },
      { variant: small, packages: 1 },
    ]);
  });

  it('counts packages in hundredths, so 70.7 of a 10.1 size is 7, not 8', () => {
    const syrup = product(2, 'סירופ', [size(10.1)]);
    expect(packFromStock(syrup, 70.7)?.[0].packages).toBe(7);
  });

  it('returns null when all sizes together are not enough', () => {
    const cola = product(2, 'קולה', [
      size(1500, { inStock: 1 }),
      size(2000, { inStock: 1 }),
    ]);
    expect(packFromStock(cola, 4500)).toBeNull();
  });

  it('returns null for a product with no sizes for sale', () => {
    expect(packFromStock(product(2, 'קולה', []), 1000)).toBeNull();
  });
});
