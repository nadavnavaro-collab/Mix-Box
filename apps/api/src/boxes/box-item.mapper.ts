import type { BoxItem } from '@mixbox/contracts';
import { bySize, productImages, toVariant } from '../catalog/catalog.mapper';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';
import type { Product } from '../catalog/entities/product.entity';

/**
 * One size of one product as a box line, for the packed box and the edited
 * box's quote alike, so both show the same fields and the same picture rule.
 * Expects the product with its subcategory, category and sizes for sale loaded.
 */
export function toBoxItem(
  product: Product,
  variant: ProductVariant,
  packages: number,
): BoxItem {
  // An empty list would hide "another size" from the editor without a word
  if (!product.variants) {
    throw new Error(
      `toBoxItem: sizes of product ${product.id} were not loaded`,
    );
  }
  const size = toVariant(product, variant);
  return {
    productId: product.id,
    productUrlName: product.urlName,
    productName: product.name,
    group: product.subcategory.category.boxGroup,
    variant: size,
    sizes: bySize(product.variants).map((other) => toVariant(product, other)),
    // the size's own picture, else the product's
    image: size.images[0] ?? productImages(product)[0] ?? null,
    packages,
    total: packages * variant.price,
    content: {
      amount: packages * variant.itemsPerPack * variant.contentPerItem,
      unit: product.contentUnit,
    },
  };
}
