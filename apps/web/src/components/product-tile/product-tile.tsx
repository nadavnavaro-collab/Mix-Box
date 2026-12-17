import type { VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { productTileVariants } from './constants';

export type ProductTileProps = Required<
  VariantProps<typeof productTileVariants>
> & { children: ReactNode };

/** The coloured square behind a product image. */
export function ProductTile({ boxGroup, size, children }: ProductTileProps) {
  return (
    <div className={productTileVariants({ boxGroup, size })}>{children}</div>
  );
}
