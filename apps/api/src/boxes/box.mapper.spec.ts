import { BoxGroup } from '@mixbox/contracts';
import { image, product, variant } from '../catalog/catalog.fixtures';
import type { Product } from '../catalog/entities/product.entity';
import type { PackedBox } from './box-engine';
import { toEngineProduct } from './box-packing';
import { toBoxDetail, toBoxSummary } from './box.mapper';
import { Box } from './entities/box.entity';

const box = Object.assign(new Box(), {
  id: 3,
  urlName: 'pre-game',
  name: 'Pre-Game Box',
  title: 'פרה־גיים',
  description: '…',
  imagePath: '/boxes/pre-game.svg',
  fixedParticipants: null,
  isActive: true,
  rules: [],
});

const cola = product({
  id: 7,
  variants: [variant({ id: 1, contentPerItem: 1500, price: 900 })],
});
const soda = product({
  id: 8,
  urlName: 'soda',
  name: 'סודה',
  variants: [variant({ id: 2, contentPerItem: 1500, price: 600 })],
});
const products = new Map<number, Product>([
  [7, cola],
  [8, soda],
]);

const item = (p: Product, packages: number) => {
  const engine = toEngineProduct(
    Object.assign(p, {
      subcategoryId: p.subcategory.id,
      subcategory: Object.assign(p.subcategory, { categoryId: 1 }),
    }),
  );
  const size = engine.variants[0];
  return {
    product: engine,
    variant: size,
    packages,
    total: size.price * packages,
  };
};

describe('toBoxSummary', () => {
  it('shows the box and its "from" price', () => {
    expect(toBoxSummary(box, 24770)).toEqual({
      id: 3,
      urlName: 'pre-game',
      name: 'Pre-Game Box',
      title: 'פרה־גיים',
      description: '…',
      imagePath: '/boxes/pre-game.svg',
      fixedParticipants: null,
      fromPrice: 24770,
    });
  });
});

const PRICE = {
  percent: 10,
  discount: 360,
  finalPrice: 3240,
  floorApplies: false,
  next: { percent: 12, add: 16853 },
};

describe('toBoxDetail', () => {
  const packed: PackedBox = {
    lines: [
      {
        group: BoxGroup.DRINKS,
        items: [item(cola, 4)],
        kept: 1,
        lineTotal: 3600,
        notices: [{ kind: 'SIZE_CHANGED', productName: 'קולה' }],
        options: [
          {
            product: item(soda, 1).product,
            items: [item(soda, 1)],
            total: 600,
          },
        ],
      },
    ],
    notices: [{ kind: 'OUT_OF_STOCK', productName: 'קשיות' }],
    regularTotal: 3600,
    essentialsUnavailable: false,
  };

  it('maps lines, items with their size label, notices and options', () => {
    const detail = toBoxDetail(box, 7, packed, products, PRICE);
    expect(detail).not.toHaveProperty('fromPrice');
    expect(detail).toMatchObject({
      urlName: 'pre-game',
      participants: 7,
      regularTotal: 3600,
      price: PRICE,
      notices: [{ kind: 'OUT_OF_STOCK', productName: 'קשיות' }],
    });
    expect(detail.lines).toEqual([
      {
        group: BoxGroup.DRINKS,
        items: [
          {
            productId: 7,
            productUrlName: 'cola',
            productName: 'קולה',
            group: BoxGroup.DRINKS,
            variant: expect.objectContaining({ id: 1, price: 900 }),
            sizes: [expect.objectContaining({ id: 1 })],
            image: expect.objectContaining({
              path: '/products/cola.jpg',
              alt: 'קולה',
            }),
            packages: 4,
            total: 3600,
            content: { amount: 6000, unit: 'ML' },
          },
        ],
        kept: 1,
        lineTotal: 3600,
        notices: [{ kind: 'SIZE_CHANGED', productName: 'קולה' }],
        options: [
          {
            productName: 'סודה',
            items: [expect.objectContaining({ productId: 8, packages: 1 })],
            total: 600,
          },
        ],
      },
    ]);
  });

  it('uses the size’s own picture before the product’s, and none when neither has one', () => {
    const own = image('/products/cola-can.jpg');
    const withOwn = new Map(products);
    withOwn.set(7, {
      ...cola,
      variants: [{ ...cola.variants[0], images: [own] }],
    } as Product);
    withOwn.set(8, { ...soda, images: [] } as Product);
    const [line] = toBoxDetail(box, 7, packed, withOwn, PRICE).lines;
    expect(line.items[0].image?.path).toBe('/products/cola-can.jpg');
    expect(line.options[0].items[0].image).toBeNull();
  });

  it('fails loudly on an item whose product was not loaded', () => {
    expect(() =>
      toBoxDetail(box, 7, packed, new Map([[7, cola]]), PRICE),
    ).toThrow('Packed item 8/2 was not loaded');
  });
});
