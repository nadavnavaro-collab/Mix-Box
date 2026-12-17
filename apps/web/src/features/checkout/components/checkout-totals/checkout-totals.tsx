import type {
  CartTotals,
  FulfillmentMethod,
  FulfillmentOption,
} from '@mixbox/contracts';
import { PriceRow } from '../../../../components/price-row';
import { CHECKOUT_COPY } from '../../copy';

export type CheckoutTotalsProps = {
  totals: CartTotals;
  method: FulfillmentMethod;
  /** The chosen method's fee and the order's total with it. */
  option: FulfillmentOption;
};

/** Beside every step: the products, the box discount, delivery and what is paid. */
export function CheckoutTotals({
  totals,
  method,
  option,
}: CheckoutTotalsProps) {
  const copy = CHECKOUT_COPY.totals;
  return (
    <aside
      aria-label={copy.title}
      className="flex flex-col gap-3.5 rounded-hero bg-line p-7 lg:sticky lg:top-28 lg:w-80 lg:shrink-0"
    >
      <h2 className="m-0 text-heading font-extrabold">{copy.heading}</h2>
      <PriceRow label={copy.regular} amount={totals.regularTotal} />
      {totals.discount > 0 && (
        <PriceRow
          label={copy.discount}
          amount={totals.discount}
          tone="discount"
        />
      )}
      <PriceRow label={copy[method]} amount={option.fee} freeText={copy.free} />
      <PriceRow label={copy.total} amount={option.total} tone="final" />
      <span className="text-center text-caption text-ink-soft">
        {copy.note}
      </span>
    </aside>
  );
}
