import type { BoxGroup, BoxItem } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PriceTag } from '../price-tag';
import { ProductImage } from '../product-image';
import { ProductTile } from '../product-tile';
import { routes } from '../../lib/routes';
import { BOX_COPY } from '../copy';

export type BoxItemRowProps = {
  item: BoxItem;
  group: BoxGroup;
  /** Controls for the item (the editor's size chips and stepper); without them, how many. */
  children?: ReactNode;
};

/** One size of one product in the box: picture, size, unit price, how many, line price. */
export function BoxItemRow({ item, group, children }: BoxItemRowProps) {
  const copy = BOX_COPY.result;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <ProductTile boxGroup={group} size="thumb">
        <ProductImage image={item.image} name={item.productName} size="sm" />
      </ProductTile>
      <div className="flex min-w-40 flex-1 flex-col gap-1">
        <Link
          to={routes.product(item.productUrlName, item.variant.id)}
          className="text-lead font-semibold text-ink no-underline hover:text-brand"
        >
          {item.productName}
        </Link>
        <span className="text-caption text-ink-soft">
          {item.variant.label} · {copy.unitPrice(item.variant.price)}
        </span>
      </div>
      {children ?? (
        <span className="text-body text-ink-soft">
          {copy.quantity(item.packages)}
        </span>
      )}
      <PriceTag amount={item.total} />
    </div>
  );
}
