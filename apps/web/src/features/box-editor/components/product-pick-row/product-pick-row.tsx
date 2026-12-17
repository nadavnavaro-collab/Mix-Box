import type { ProductSummary } from '@mixbox/contracts';
import { PriceTag } from '../../../../components/price-tag';
import { ProductImage } from '../../../../components/product-image';
import { imageFor, pickVariant } from '../../../../lib/variants';
import { Button } from '../../../../ui/button';

export type ProductPickRowProps = {
  product: ProductSummary;
  /** The button's text ("הוספה", "החלפה"). */
  actionLabel: string;
  /** Its accessible name, which says which product and size. */
  actionName: (name: string, size: string) => string;
  /** Picks the product in its default size. */
  onPick: (variantId: number) => void;
};

/** A product the shopper can put in the box: picture, name · size, price, action. */
export function ProductPickRow({
  product,
  actionLabel,
  actionName,
  onPick,
}: ProductPickRowProps) {
  const variant = pickVariant(product.variants, product.defaultVariantId);
  return (
    <div className="flex items-center gap-3">
      <ProductImage
        image={imageFor(variant, product)}
        name={product.name}
        size="sm"
      />
      <span className="flex-1 text-body font-bold">
        {product.name} · {variant.label}
      </span>
      <PriceTag amount={variant.price} />
      <Button
        variant="secondary"
        size="sm"
        aria-label={actionName(product.name, variant.label)}
        onClick={() => onPick(variant.id)}
      >
        {actionLabel}
      </Button>
    </div>
  );
}
