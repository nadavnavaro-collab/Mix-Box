import type { VariantProps } from 'class-variance-authority';
import { formatPrice } from '../../lib/format-price';
import { PRODUCT_COPY } from '../copy';
import { priceTagVariants } from './constants';

export type PriceTagProps = {
  /** In agorot. */
  amount: number;
  /** The lowest price among several sizes: prefixed with "החל מ־". */
  from?: boolean;
} & VariantProps<typeof priceTagVariants>;

export function PriceTag({ amount, from = false, size }: PriceTagProps) {
  return (
    <span className={priceTagVariants({ size })}>
      {from && (
        <span className="text-body font-semibold">
          {PRODUCT_COPY.fromPrice}{' '}
        </span>
      )}
      {formatPrice(amount)}
    </span>
  );
}
