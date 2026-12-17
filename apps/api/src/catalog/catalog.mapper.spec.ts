import { ContentUnit } from '@mixbox/contracts';
import { image, product, variant } from './catalog.fixtures';
import {
  bySize,
  defaultVariant,
  formatVariantLabel,
  fromPrice,
  toDetail,
  toSummary,
} from './catalog.mapper';

const stripIsolates = (text: string) => text.replace(/[\u2066\u2069]/g, '');

describe('formatVariantLabel', () => {
  it.each([
    [1, 700, ContentUnit.ML, '700 מ״ל'],
    [1, 1500, ContentUnit.ML, '1.5 ל׳'],
    [6, 330, ContentUnit.ML, '6×330 מ״ל'],
    [6, 1500, ContentUnit.ML, '6×1.5 ל׳'],
    [1, 200, ContentUnit.G, '200 ג׳'],
    [1, 2000, ContentUnit.G, '2 ק״ג'],
    [1, 1, ContentUnit.PIECE, 'יחידה'],
    [20, 1, ContentUnit.PIECE, '×20'],
  ])('%i × %d %s → %s', (items, content, unit, label) => {
    expect(stripIsolates(formatVariantLabel(items, content, unit))).toBe(label);
  });

  it('isolates the pack part so RTL text keeps "6×330" in order', () => {
    expect(formatVariantLabel(6, 330, ContentUnit.ML)).toBe(
      '\u20666×330\u2069 מ״ל',
    );
    expect(formatVariantLabel(20, 1, ContentUnit.PIECE)).toBe(
      '\u2066×20\u2069',
    );
  });
});

describe('sizes', () => {
  const sizes = [
    variant({ id: 1, itemsPerPack: 6, contentPerItem: 330, inStock: 5 }), // 1980 ml
    variant({ id: 2, contentPerItem: 2000, inStock: 0 }),
    variant({ id: 3, contentPerItem: 1500, inStock: 0 }),
  ];

  it('orders sizes smallest pack first', () => {
    expect(bySize(sizes).map((v) => v.id)).toEqual([3, 1, 2]);
  });

  it('defaults to the smallest size in stock', () => {
    expect(defaultVariant(bySize(sizes)).id).toBe(1);
  });

  it('defaults to the smallest size when nothing is in stock', () => {
    const soldOut = sizes.map((v) => ({ ...v, inStock: 0 }) as typeof v);
    expect(defaultVariant(bySize(soldOut)).id).toBe(3);
  });
});

describe('fromPrice', () => {
  it('ignores a cheaper size that is sold out', () => {
    const sizes = [
      variant({ id: 1, price: 890, inStock: 0 }),
      variant({ id: 2, price: 2490, inStock: 2 }),
      variant({ id: 3, price: 1090, inStock: 7 }),
    ];
    expect(fromPrice(sizes)).toBe(1090);
  });

  it('shows the lowest price when nothing is in stock', () => {
    const sizes = [
      variant({ id: 1, price: 1090, inStock: 0 }),
      variant({ id: 2, price: 890, inStock: 0 }),
    ];
    expect(fromPrice(sizes)).toBe(890);
  });
});

describe('toSummary', () => {
  it('tags alcohol and adult-themed products 18+, like the age rule hides them', () => {
    const tag = (fields: Parameters<typeof product>[0]) =>
      toSummary(product(fields)).isAgeRestricted;
    expect(tag({})).toBe(false);
    expect(tag({ isAdultThemed: true })).toBe(true);
    const spirits = product();
    spirits.subcategory.category.isAlcoholic = true;
    expect(toSummary(spirits).isAgeRestricted).toBe(true);
  });

  it('shows the lowest price in stock, the size count and the default size', () => {
    const summary = toSummary(
      product({
        variants: [
          variant({ id: 2, contentPerItem: 2000, price: 1090, inStock: 3 }),
          variant({ id: 1, contentPerItem: 1500, price: 890, inStock: 0 }),
        ],
      }),
    );
    expect(summary).toMatchObject({
      fromPrice: 1090,
      sizeCount: 2,
      defaultVariantId: 2,
      isInStock: true,
      isAgeRestricted: false,
      category: { urlName: 'soft-drinks', boxGroup: 'DRINKS' },
      subcategory: { urlName: 'soft-drinks-classic' },
    });
    expect(summary.variants.map((v) => [v.id, v.label])).toEqual([
      [1, '1.5 ל׳'],
      [2, '2 ל׳'],
    ]);
  });

  it("uses the product image, else the default size's own image", () => {
    const sizeImage = [
      variant({ id: 1, images: [image('/products/cola-two.jpg')] }),
    ];
    expect(toSummary(product({ variants: sizeImage })).mainImage).toMatchObject(
      {
        path: '/products/cola.jpg',
        alt: 'קולה',
      },
    );
    expect(
      toSummary(product({ images: [], variants: sizeImage })).mainImage?.path,
    ).toBe('/products/cola-two.jpg');
  });

  it('has no main image when there is none', () => {
    expect(toSummary(product({ images: [] })).mainImage).toBeNull();
  });
});

describe('toDetail', () => {
  it('returns the description, ordered images and labelled sizes', () => {
    const detail = toDetail(
      product({
        images: [image('/b.jpg', 1), image('/a.jpg', 0)],
        variants: [
          variant({ id: 2, itemsPerPack: 6, contentPerItem: 330, price: 2490 }),
          variant({ id: 1, contentPerItem: 1500, price: 890 }),
        ],
      }),
    );
    expect(detail.description).toBe('קרה ומוגזת.');
    expect(detail.images.map((i) => i.path)).toEqual(['/a.jpg', '/b.jpg']);
    expect(
      detail.variants.map((v) => [v.id, stripIsolates(v.label), v.price]),
    ).toEqual([
      [1, '1.5 ל׳', 890],
      [2, '6×330 מ״ל', 2490],
    ]);
  });
});
