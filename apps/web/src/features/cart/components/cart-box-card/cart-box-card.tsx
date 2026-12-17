import type { CartBoxView } from '@mixbox/contracts';
import { useId } from 'react';
import { BoxItemRow } from '../../../../components/box-item-row';
import { ProductImage } from '../../../../components/product-image';
import { routes } from '../../../../lib/routes';
import { Button } from '../../../../ui/button';
import { ButtonLink } from '../../../../ui/button-link';
import { CART_COPY } from '../../copy';
import { Alert } from '../../../../ui/alert';
import { PriceRow } from '../../../../components/price-row';

export type CartBoxCardProps = {
  box: CartBoxView;
  /** A cart change is saving: no second removal meanwhile. */
  busy: boolean;
  onRemove: () => void;
};

/**
 * A box in the cart: its items as the editor shows them, its discount, its
 * issues on the box, a link to rebuild it in the editor (a ready-made box)
 * and a way out.
 */
export function CartBoxCard({ box, busy, onRemove }: CartBoxCardProps) {
  const copy = CART_COPY.box;
  const titleId = useId();
  const title = box.readyMade?.title ?? copy.customTitle;
  const image = box.readyMade
    ? { path: box.readyMade.imagePath, alt: '' }
    : null;
  const productName = (variantId: number | null) =>
    box.items.find((item) => item.variant.id === variantId)?.productName;

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-card border border-line px-6 py-5"
    >
      <div className="flex flex-wrap items-center gap-4">
        <ProductImage image={image} name={title} size="sm" />
        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <h3 id={titleId} className="m-0 text-heading font-bold">
            {title}
          </h3>
          <span className="text-body text-ink-soft">
            {copy.participants(box.participants)}
          </span>
        </div>
        {box.readyMade && (
          <ButtonLink
            variant="secondary"
            size="sm"
            to={routes.buildYourBox({
              box: box.readyMade.urlName,
              participants: box.participants,
            })}
            aria-label={copy.rebuildLabel(title)}
          >
            {copy.rebuild}
          </ButtonLink>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-label={copy.removeLabel(title)}
          disabled={busy}
          onClick={onRemove}
        >
          {copy.remove}
        </Button>
      </div>

      <ul aria-label={copy.items(title)} className="m-0 list-none p-0">
        {box.items.map((item) => (
          <li key={item.variant.id} className="border-t border-line py-3">
            <BoxItemRow item={item} group={item.group} />
          </li>
        ))}
      </ul>

      {box.issues.length > 0 && (
        <Alert
          tone="warning"
          title={copy.issuesTitle}
          text={copy.checkoutWaits}
        >
          <ul className="m-0 ps-5 text-message text-ink-body">
            {box.issues.map((issue, index) => (
              <li key={`${issue.code}-${issue.variantId ?? 'box'}-${index}`}>
                {CART_COPY.boxIssue(issue, productName(issue.variantId))}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <PriceRow label={copy.regular} amount={box.regularTotal} />
        {box.discountRate > 0 && (
          <PriceRow
            label={copy.discount(box.discountRate)}
            amount={box.regularTotal - box.finalTotal}
            tone="discount"
          />
        )}
        <PriceRow label={copy.final} amount={box.finalTotal} tone="final" />
      </div>
    </article>
  );
}
