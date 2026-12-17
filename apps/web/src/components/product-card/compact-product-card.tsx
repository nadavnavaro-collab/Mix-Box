import type { ProductSummary } from '@mixbox/contracts';
import { Link } from 'react-router-dom';
import { routes } from '../../lib/routes';
import { imageFor, pickVariant } from '../../lib/variants';
import { PRODUCT_COPY } from '../copy';
import { ProductImage } from '../product-image';
import { ProductTile } from '../product-tile';
import { productCardClass } from './constants';
import { ProductCardName } from './product-card-name';
import { ProductCardPrice } from './product-card-price';

export type CompactProductCardProps = { product: ProductSummary };

/**
 * A short card for lists such as "מוצרים דומים": image, name and price, built
 * from the same pieces as ProductCard, with no size picker or cart button.
 */
export function CompactProductCard({ product }: CompactProductCardProps) {
  const variant = pickVariant(product.variants, product.defaultVariantId);
  const href = routes.product(product.urlName);

  return (
    <article className={productCardClass}>
      <ProductTile boxGroup={product.category.boxGroup} size="compact">
        <Link to={href} aria-label={PRODUCT_COPY.toProduct(product.name)}>
          <ProductImage
            image={imageFor(variant, product)}
            name={product.name}
            size="md"
          />
        </Link>
      </ProductTile>
      <ProductCardName product={product} href={href} />
      <ProductCardPrice product={product} variant={variant} />
    </article>
  );
}
