import { Category } from './category.entity';
import { ProductImage } from './product-image.entity';
import { ProductVariant } from './product-variant.entity';
import { Product } from './product.entity';
import { Subcategory } from './subcategory.entity';

export const CATALOG_ENTITIES = [
  Category,
  Subcategory,
  Product,
  ProductVariant,
  ProductImage,
];
