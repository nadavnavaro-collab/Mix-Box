import type { ProductSummary, Variant } from '@mixbox/contracts';
import { hasSeveralSizes } from '../../lib/variants';
import { PriceTag } from '../price-tag';

export type ProductCardPriceProps = {
  product: ProductSummary;
  variant: Variant;
};

/** "החל מ־" the lowest price when the product has several sizes, else the size's price. */
export function ProductCardPrice({ product, variant }: ProductCardPriceProps) {
  return hasSeveralSizes(product) ? (
    <PriceTag amount={product.fromPrice} from />
  ) : (
    <PriceTag amount={variant.price} />
  );
}
