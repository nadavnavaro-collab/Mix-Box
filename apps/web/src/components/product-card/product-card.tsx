import { isSoldOut, type ProductSummary } from '@mixbox/contracts';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../lib/routes';
import { hasSeveralSizes, imageFor, pickVariant } from '../../lib/variants';
import type { AddVariantToCart } from '../add-to-cart-button';
import { PRODUCT_COPY } from '../copy';
import { ProductImage } from '../product-image';
import { ProductTile } from '../product-tile';
import { StockBadge } from '../stock-badge';
import { VariantSelector } from '../variant-selector';
import { productCardClass } from './constants';
import { ProductCardName } from './product-card-name';
import { ProductCardPrice } from './product-card-price';

export type ProductCardProps = {
  product: ProductSummary;
  /** The cart button, given the size shown; the app passes the cart's. */
  addToCart?: AddVariantToCart;
};

/**
 * The one product card of the store: each product once, with "החל מ־" when it
 * has several sizes, and a size picker that updates the image and stock.
 */
export function ProductCard({ product, addToCart }: ProductCardProps) {
  const [selectedId, setSelectedId] = useState(product.defaultVariantId);
  const variant = pickVariant(
    product.variants,
    product.defaultVariantId,
    selectedId,
  );
  const multi = hasSeveralSizes(product);
  // The selected size decides, so the image, badge and button always agree
  const soldOut = isSoldOut(variant);
  const href = routes.product(product.urlName, multi ? variant.id : undefined);

  return (
    <article className={productCardClass}>
      <ProductTile boxGroup={product.category.boxGroup} size="card">
        <Link to={href} aria-label={PRODUCT_COPY.toProduct(product.name)}>
          <ProductImage
            image={imageFor(variant, product)}
            name={product.name}
            size="md"
            dimmed={soldOut}
          />
        </Link>
        <StockBadge variant={variant} className="absolute top-2.5 right-2.5" />
      </ProductTile>
      <span className="text-caption text-ink-soft">
        {product.subcategory.name}
      </span>
      <ProductCardName product={product} href={href} />
      <ProductCardPrice product={product} variant={variant} />
      {multi && (
        <VariantSelector
          variants={product.variants}
          selectedId={variant.id}
          onSelect={(v) => setSelectedId(v.id)}
          label={PRODUCT_COPY.chooseSize(product.name)}
        />
      )}
      {addToCart?.(variant)}
    </article>
  );
}
