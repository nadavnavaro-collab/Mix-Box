import type { ProductSummary } from '@mixbox/contracts';
import { useId } from 'react';
import { CompactProductCard } from '../../../../components/product-card';
import { CATALOG_COPY } from '../../copy';
import { ProductGrid } from '../product-grid';

export type SimilarProductsProps = { products: ProductSummary[] };

/** Compact cards under the product; renders nothing when the list is empty. */
export function SimilarProducts({ products }: SimilarProductsProps) {
  const titleId = useId();
  if (products.length === 0) return null;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-5">
      <h2 id={titleId} className="m-0 text-section font-extrabold">
        {CATALOG_COPY.product.similarTitle}
      </h2>
      <ProductGrid>
        {products.map((product) => (
          <CompactProductCard key={product.id} product={product} />
        ))}
      </ProductGrid>
    </section>
  );
}
