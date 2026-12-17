import {
  type CartIssue,
  type CartItemView,
  type CartLineView,
  type HiddenCartItemView,
  isHiddenCartItem,
} from '@mixbox/contracts';
import { Link } from 'react-router-dom';
import { PriceTag } from '../../../../components/price-tag';
import { ProductImage } from '../../../../components/product-image';
import { QuantityStepper } from '../../../../components/quantity-stepper';
import { routes } from '../../../../lib/routes';
import { Button } from '../../../../ui/button';
import { CART_COPY } from '../../copy';
import { Alert } from '../../../../ui/alert';

export type CartItemLineProps = {
  item: CartLineView;
  /** A cart change is saving: the line waits for it. */
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
};

/** A loose line on /cart; a line hidden from this viewer says only why, and can go. */
export function CartItemLine({ item, ...actions }: CartItemLineProps) {
  return isHiddenCartItem(item) ? (
    <HiddenLine item={item} {...actions} />
  ) : (
    <LooseLine item={item} {...actions} />
  );
}

type LineProps<T> = Omit<CartItemLineProps, 'item'> & { item: T };

function LooseLine({
  item,
  busy,
  onQuantity,
  onRemove,
}: LineProps<CartItemView>) {
  const copy = CART_COPY.item;
  const name = copy.name(item.productName, item.variant.label);
  return (
    <li
      aria-label={name}
      className="flex flex-col gap-2 border-t border-line py-4"
    >
      <div className="flex flex-wrap items-center gap-4">
        <ProductImage image={item.image} name={item.productName} size="sm" />
        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <Link
            to={routes.product(item.productUrlName, item.variantId)}
            className="text-lead font-semibold text-ink no-underline hover:text-brand"
          >
            {item.productName}
          </Link>
          <span className="text-caption text-ink-soft">
            {item.variant.label} · {copy.unitPrice(item.unitPrice)}
          </span>
        </div>
        <QuantityStepper
          value={item.quantity}
          max={item.maxQuantity}
          onChange={onQuantity}
          onRemove={onRemove}
          name={name}
          disabled={busy}
          stockHint={!item.issue}
        />
        <PriceTag amount={item.lineTotal} />
        <Button
          variant="ghost"
          size="sm"
          aria-label={copy.removeLabel(name)}
          disabled={busy}
          onClick={onRemove}
        >
          {copy.remove}
        </Button>
      </div>
      {item.issue && <IssueAlert issue={item.issue} />}
    </li>
  );
}

/** A line's issue: nothing failed, it waits to be fixed, so a warning. */
function IssueAlert({ issue }: { issue: CartIssue }) {
  return (
    <Alert
      tone="warning"
      size="sm"
      title={CART_COPY.issue(issue)}
      text={CART_COPY.issueFix(issue)}
    />
  );
}

function HiddenLine({ item, busy, onRemove }: LineProps<HiddenCartItemView>) {
  const copy = CART_COPY.item;
  return (
    <li
      aria-label={copy.hiddenName}
      className="flex flex-wrap items-center gap-4 border-t border-line py-4"
    >
      <div className="flex-1">
        <IssueAlert issue={item.issue} />
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-label={copy.hiddenRemoveLabel}
        disabled={busy}
        onClick={onRemove}
      >
        {copy.remove}
      </Button>
    </li>
  );
}
