import type { ProductSummary } from '@mixbox/contracts';
import { Link } from 'react-router-dom';
import { AgeTag } from '../age-tag';

export type ProductCardNameProps = { product: ProductSummary; href: string };

/** The card's heading: the product name as a link, with the 18+ tag. */
export function ProductCardName({ product, href }: ProductCardNameProps) {
  return (
    <h3 className="m-0 flex items-center gap-1.5 text-lead leading-tight font-bold">
      <Link to={href} className="text-ink no-underline hover:text-brand">
        {product.name}
      </Link>
      {product.isAgeRestricted && <AgeTag />}
    </h3>
  );
}
