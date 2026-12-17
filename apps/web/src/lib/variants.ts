import { type Image, isSoldOut, type Variant } from '@mixbox/contracts';

export type VariantState = 'selected' | 'available' | 'soldOut';

/** How a size looks in any picker (chips, thumbnails): a sold-out size can't be selected, even if it was asked for. */
export function variantState(
  variant: Pick<Variant, 'id' | 'inStock'>,
  selectedId: number,
): VariantState {
  if (isSoldOut(variant)) return 'soldOut';
  return variant.id === selectedId ? 'selected' : 'available';
}

/** A product with several sizes shows "החל מ־" and a size picker. */
export const hasSeveralSizes = (product: { variants: unknown[] }) =>
  product.variants.length > 1;

/**
 * The size to show: the requested one if it exists and is in stock,
 * otherwise the product's default (smallest in stock).
 */
export function pickVariant(
  variants: Variant[],
  defaultVariantId: number,
  requestedId?: number,
): Variant {
  const requested = variants.find((v) => v.id === requestedId && !isSoldOut(v));
  return (
    requested ?? variants.find((v) => v.id === defaultVariantId) ?? variants[0]
  );
}

/**
 * The image for a size: its own, else the product's first image, else the
 * product's main image. The card and the product page both ask this, so they
 * never show a picture of a different size in two different ways.
 */
export function imageFor(
  variant: Variant,
  product: { images?: Image[]; mainImage: Image | null },
): Image | null {
  return variant.images[0] ?? product.images?.[0] ?? product.mainImage;
}
