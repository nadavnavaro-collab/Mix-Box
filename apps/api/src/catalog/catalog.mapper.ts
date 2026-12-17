import {
  type Category as CategoryDto,
  type CategoryRef,
  ContentUnit,
  type Image,
  isSoldOut,
  type ProductDetail,
  type ProductSummary,
  type Subcategory as SubcategoryDto,
  type Variant,
} from '@mixbox/contracts';
import { Category } from './entities/category.entity';
import { ProductImage } from './entities/product-image.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { Product } from './entities/product.entity';
import { Subcategory } from './entities/subcategory.entity';

/**
 * Pure mapping from entities to API responses, with no database access. It
 * trusts its input: the catalog query has already dropped sizes that are not
 * for sale and products with none left.
 */

const UNIT_LABELS: Record<ContentUnit, { small: string; large?: string }> = {
  [ContentUnit.ML]: { small: 'מ״ל', large: 'ל׳' },
  [ContentUnit.G]: { small: 'ג׳', large: 'ק״ג' },
  [ContentUnit.PIECE]: { small: '' },
};

/** Left-to-right isolate, so "6×330" isn't reordered to "330×6" inside RTL text. */
const ltr = (text: string) => `\u2066${text}\u2069`;

function formatAmount(content: number, unit: ContentUnit): [number, string] {
  const { small, large } = UNIT_LABELS[unit];
  if (large && content >= 1000) return [content / 1000, large];
  return [content, small];
}

/** "700 מ״ל", "1.5 ל׳", "6×330 מ״ל", "2 ק״ג", "יחידה", "×20". */
export function formatVariantLabel(
  itemsPerPack: number,
  contentPerItem: number,
  unit: ContentUnit,
): string {
  if (unit === ContentUnit.PIECE) {
    return itemsPerPack === 1 ? 'יחידה' : ltr(`×${itemsPerPack}`);
  }
  const [amount, unitLabel] = formatAmount(contentPerItem, unit);
  return itemsPerPack === 1
    ? `${amount} ${unitLabel}`
    : `${ltr(`${itemsPerPack}×${amount}`)} ${unitLabel}`;
}

/** What the size rules need from a size; the box engine passes its own shape. */
type Sized = Pick<
  ProductVariant,
  'id' | 'itemsPerPack' | 'contentPerItem' | 'inStock'
>;

export const packSize = (variant: Sized) =>
  variant.itemsPerPack * variant.contentPerItem;

/** Smallest pack first. */
export function bySize<V extends Sized>(variants: V[]): V[] {
  return [...variants].sort((a, b) => packSize(a) - packSize(b) || a.id - b.id);
}

/** The smallest size in stock, else the smallest size. Expects `bySize` order. */
export function defaultVariant<V extends Sized>(sizes: V[]): V {
  return sizes.find((variant) => !isSoldOut(variant)) ?? sizes[0];
}

/**
 * "החל מ־": the lowest price the shopper can buy now, so a sold-out cheap size
 * doesn't advertise a price nobody can get. All sizes when none is in stock.
 * The price sort uses its SQL side, `fromPriceSql` in catalog.scopes.ts, so
 * the order and the card agree; change the two together.
 */
export function fromPrice(sizes: ProductVariant[]): number {
  const inStock = sizes.filter((variant) => !isSoldOut(variant));
  return Math.min(...(inStock.length ? inStock : sizes).map((v) => v.price));
}

const byOrder = (a: ProductImage, b: ProductImage) =>
  a.imageOrder - b.imageOrder;

function toImage(image: ProductImage, alt: string): Image {
  return {
    path: image.path,
    alt,
    sourceUrl: image.sourceUrl,
    author: image.author,
    license: image.license,
  };
}

const toRef = ({
  id,
  urlName,
  name,
}: Category | Subcategory): SubcategoryDto => ({
  id,
  urlName,
  name,
});

const toCategoryRef = (category: Category): CategoryRef => ({
  ...toRef(category),
  boxGroup: category.boxGroup,
});

export function toCategory(
  category: Category,
  productCount: number,
): CategoryDto {
  return {
    ...toCategoryRef(category),
    productCount,
    subcategories: [...(category.subcategories ?? [])]
      .sort((a, b) => a.id - b.id)
      .map(toRef),
  };
}

export function toVariant(product: Product, variant: ProductVariant): Variant {
  const label = formatVariantLabel(
    variant.itemsPerPack,
    variant.contentPerItem,
    product.contentUnit,
  );
  return {
    id: variant.id,
    label,
    price: variant.price,
    inStock: variant.inStock,
    images: [...(variant.images ?? [])]
      .sort(byOrder)
      .map((image) => toImage(image, `${product.name} ${label}`)),
  };
}

/** A product with its subcategory, category and sizes for sale loaded. */
export function toSummary(product: Product): ProductSummary {
  const sizes = bySize(product.variants);
  const chosen = defaultVariant(sizes);
  const variants = sizes.map((variant) => toVariant(product, variant));
  const images = productImages(product);

  return {
    id: product.id,
    urlName: product.urlName,
    name: product.name,
    category: toCategoryRef(product.subcategory.category),
    subcategory: toRef(product.subcategory),
    fromPrice: fromPrice(sizes),
    sizeCount: sizes.length,
    defaultVariantId: chosen.id,
    isInStock: sizes.some((variant) => !isSoldOut(variant)),
    // The same two facts the age rule (`visibleTo`) hides products by
    isAgeRestricted:
      product.subcategory.category.isAlcoholic || product.isAdultThemed,
    // The product's own image first, so a size without a photo falls back to
    // the same picture on the card as on the product page (web `imageFor`)
    mainImage:
      images[0] ??
      variants.find((variant) => variant.id === chosen.id)?.images[0] ??
      null,
    variants,
  };
}

export function productImages(product: Product): Image[] {
  return [...(product.images ?? [])]
    .sort(byOrder)
    .map((image) => toImage(image, product.name));
}

export function toDetail(product: Product): ProductDetail {
  return {
    ...toSummary(product),
    description: product.description,
    images: productImages(product),
  };
}
