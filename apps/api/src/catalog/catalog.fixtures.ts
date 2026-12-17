import { BoxGroup, ContentUnit, ImageLicense } from '@mixbox/contracts';
import { Category } from './entities/category.entity';
import { ProductImage } from './entities/product-image.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { Product } from './entities/product.entity';
import { Subcategory } from './entities/subcategory.entity';

/** Small in-memory catalog rows for the catalog tests. */

export function image(path: string, imageOrder = 0): ProductImage {
  return Object.assign(new ProductImage(), {
    path,
    imageOrder,
    sourceUrl: `https://example.org${path}`,
    author: 'Tester',
    license: ImageLicense.CC0,
  });
}

export function variant(
  fields: Partial<ProductVariant> & { id: number },
): ProductVariant {
  return Object.assign(new ProductVariant(), {
    itemsPerPack: 1,
    contentPerItem: 1000,
    price: 1000,
    inStock: 10,
    isForSale: true,
    images: [],
    ...fields,
  });
}

export function product(fields: Partial<Product> = {}): Product {
  const category = Object.assign(new Category(), {
    id: 1,
    urlName: 'soft-drinks',
    name: 'שתייה קלה ומיקסרים',
    boxGroup: BoxGroup.DRINKS,
    isAlcoholic: false,
  });
  const subcategory = Object.assign(new Subcategory(), {
    id: 2,
    urlName: 'soft-drinks-classic',
    name: 'משקאות קלים',
    category,
  });
  return Object.assign(new Product(), {
    id: 7,
    urlName: 'cola',
    name: 'קולה',
    description: 'קרה ומוגזת.',
    contentUnit: ContentUnit.ML,
    isAdultThemed: false,
    subcategory,
    images: [image('/products/cola.jpg')],
    variants: [variant({ id: 1 })],
    ...fields,
  });
}
