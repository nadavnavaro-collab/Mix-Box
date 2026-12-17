import { BoxGroup } from '@mixbox/contracts';
import { image, product, variant } from '../catalog/catalog.fixtures';
import { toBoxItem } from './box-item.mapper';

describe('toBoxItem', () => {
  const size = variant({ id: 3, contentPerItem: 1500, price: 890 });

  it('names the product, its group, the size and the line total', () => {
    expect(toBoxItem(product({ variants: [size] }), size, 4)).toEqual({
      productId: 7,
      productUrlName: 'cola',
      productName: 'קולה',
      group: BoxGroup.DRINKS,
      variant: expect.objectContaining({
        id: 3,
        price: 890,
        label: expect.any(String),
      }),
      sizes: [expect.objectContaining({ id: 3 })],
      image: expect.objectContaining({ path: '/products/cola.jpg' }),
      packages: 4,
      total: 3560,
      // 4 bottles of 1.5 L
      content: { amount: 6000, unit: 'ML' },
    });
  });

  it('lists every size for sale, smallest first, to offer another size', () => {
    const big = variant({ id: 5, contentPerItem: 2000, price: 1090 });
    const can = variant({ id: 6, contentPerItem: 330, price: 450 });
    const item = toBoxItem(product({ variants: [big, size, can] }), size, 1);
    expect(item.sizes.map((s) => s.id)).toEqual([6, 3, 5]);
  });

  it('fails loudly when the sizes were not loaded, never an empty list', () => {
    const unloaded = Object.assign(product(), { variants: undefined });
    expect(() => toBoxItem(unloaded, size, 1)).toThrow(
      'sizes of product 7 were not loaded',
    );
  });

  it('shows the size’s own picture before the product’s, and none when neither has one', () => {
    const can = Object.assign(variant({ id: 4 }), {
      images: [image('/products/cola-can.jpg')],
    });
    expect(toBoxItem(product({ variants: [can] }), can, 1).image?.path).toBe(
      '/products/cola-can.jpg',
    );
    expect(
      toBoxItem(product({ images: [], variants: [size] }), size, 1).image,
    ).toBeNull();
  });
});
