import type { ProductDetail, Variant } from '@mixbox/contracts';
import { ProductImage } from '../../../../components/product-image';
import { imageFor, variantState } from '../../../../lib/variants';
import { CATALOG_COPY } from '../../copy';
import { thumbnailVariants } from './constants';

export type VariantThumbnailsProps = {
  variants: Variant[];
  selectedId: number;
  onSelect: (variant: Variant) => void;
  /** Product name, for the letter tile when there is no image. */
  name: string;
  /** Its images stand in for a size without its own (see `imageFor`). */
  product: Pick<ProductDetail, 'images' | 'mainImage'>;
};

/** One thumbnail per size under the main image; picking one selects that size. */
export function VariantThumbnails({
  variants,
  selectedId,
  onSelect,
  name,
  product,
}: VariantThumbnailsProps) {
  return (
    <div
      className="flex gap-3"
      role="group"
      aria-label={CATALOG_COPY.product.sizeImages}
    >
      {variants.map((variant) => {
        // The same rule as the size chips, so both pickers always agree
        const state = variantState(variant, selectedId);
        return (
          <button
            key={variant.id}
            type="button"
            disabled={state === 'soldOut'}
            aria-label={CATALOG_COPY.product.sizeImage(variant.label)}
            aria-pressed={state === 'selected'}
            onClick={() => onSelect(variant)}
            className={thumbnailVariants({ state })}
          >
            <ProductImage
              image={imageFor(variant, product)}
              name={name}
              size="sm"
              dimmed={state === 'soldOut'}
            />
          </button>
        );
      })}
    </div>
  );
}
