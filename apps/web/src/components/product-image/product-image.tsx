import type { Image } from '@mixbox/contracts';
import type { VariantProps } from 'class-variance-authority';
import { productImageVariants } from './constants';

export type ProductImageProps = {
  image: Pick<Image, 'path' | 'alt'> | null;
  /** Shown as a letter tile when there is no image. */
  name: string;
} & Required<Pick<VariantProps<typeof productImageVariants>, 'size'>> &
  Pick<VariantProps<typeof productImageVariants>, 'dimmed'>;

/** A product photo in a fixed white square; a letter tile when there is none. */
export function ProductImage({ image, name, size, dimmed }: ProductImageProps) {
  if (!image) {
    return (
      <span
        role="img"
        aria-label={name}
        className={productImageVariants({ size, dimmed, fallback: true })}
      >
        {name.charAt(0)}
      </span>
    );
  }
  return (
    <img
      src={image.path}
      alt={image.alt}
      loading="lazy"
      className={productImageVariants({ size, dimmed })}
    />
  );
}
