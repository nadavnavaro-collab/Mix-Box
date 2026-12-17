import { isSoldOut, type Variant } from '@mixbox/contracts';
import { Badge } from '../../ui/badge';
import { PRODUCT_COPY } from '../copy';

export type StockBadgeProps = {
  variant: Pick<Variant, 'inStock'>;
  className?: string;
};

/** "במלאי" or "אזל מהמלאי" for one size. */
export function StockBadge({ variant, className }: StockBadgeProps) {
  return isSoldOut(variant) ? (
    <Badge tone="muted" className={className}>
      {PRODUCT_COPY.soldOut}
    </Badge>
  ) : (
    <Badge tone="success" className={className}>
      {PRODUCT_COPY.inStock}
    </Badge>
  );
}
