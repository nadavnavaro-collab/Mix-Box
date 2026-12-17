import { formatPrice } from '../../../../lib/format-price';
import { routes } from '../../../../lib/routes';
import { Alert } from '../../../../ui/alert';
import { Button } from '../../../../ui/button';
import { TextLink } from '../../../../ui/text-link';
import { CHECKOUT_COPY, type CheckoutMessage } from '../../copy';
import type { ReviewRow } from '../../review-lines';
import { stepTitleClass } from '../../constants';

export type ReviewStepProps = {
  rows: ReviewRow[];
  /** What differs from the cart the customer saw, one sentence each. */
  changes: string[];
  /** The lines that hold checkout back, by name. */
  blocked: string[];
  /** Why the last payment didn't go through. */
  failure?: CheckoutMessage;
  onNext: () => void;
};

const detailOf = ({ detail }: ReviewRow) => {
  const copy = CHECKOUT_COPY.review;
  if ('participants' in detail) return copy.participants(detail.participants);
  const quantity = copy.quantity(detail.quantity);
  return detail.size ? `${detail.size} · ${quantity}` : quantity;
};

/** Step 1: the cart as the server priced it now, and whether checkout may go on. */
export function ReviewStep({
  rows,
  changes,
  blocked,
  failure,
  onNext,
}: ReviewStepProps) {
  const copy = CHECKOUT_COPY.review;
  const canGoOn = blocked.length === 0;
  return (
    <section aria-labelledby="checkout-review" className="flex flex-col gap-5">
      <h1 id="checkout-review" className={stepTitleClass}>
        {copy.title}
      </h1>
      {failure && <Alert tone="danger" focusOnShow {...failure} />}
      {changes.length === 0 && canGoOn && (
        <p
          role="status"
          className="m-0 rounded-xl bg-success-soft px-3.5 py-2.5 text-body font-semibold text-success"
        >
          {copy.allAvailable}
        </p>
      )}
      {changes.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface px-3.5 py-2.5">
          <p className="m-0 text-body font-semibold">{copy.changesIntro}</p>
          <ul
            aria-label={copy.changesTitle}
            className="m-0 flex flex-col gap-1 ps-5 text-body"
          >
            {changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </div>
      )}
      {/* Nothing failed: a cart line waits to be fixed, as on the cart page */}
      {!canGoOn && (
        <Alert tone="warning" title={copy.blocked}>
          <ul className="m-0 ps-5 text-message text-ink-body">
            {blocked.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </Alert>
      )}
      <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 py-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-bold">{row.name}</span>
              <span className="text-caption text-ink-soft">
                {detailOf(row)}
              </span>
            </span>
            {row.total !== null && (
              <span className="text-body font-bold">
                {formatPrice(row.total)}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" disabled={!canGoOn} onClick={onNext}>
          {copy.next}
        </Button>
        {!canGoOn && <TextLink to={routes.cart()}>{copy.backToCart}</TextLink>}
      </div>
    </section>
  );
}
