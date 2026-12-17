import type { BoxQuote } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { formatPrice } from '../../../../lib/format-price';
import { Alert } from '../../../../ui/alert';
import { BOX_EDITOR_COPY } from '../../copy';
import { ROW_TONE, type RowTone } from './constants';

export type PriceSummaryProps = {
  /** The last valid price; none before the first answer or for an empty box. */
  quote?: BoxQuote;
  /** A newer price is loading: the last one stays, marked. */
  updating: boolean;
  /** The newest price failed: the last valid one stays, if there is one. */
  failed: boolean;
  /** The cart button; the editor passes the app's when it has one. */
  cartAction?: ReactNode;
};

/** The price side panel: regular, discount, final, and what the next tier needs. */
export function PriceSummary({
  quote,
  updating,
  failed,
  cartAction,
}: PriceSummaryProps) {
  const copy = BOX_EDITOR_COPY.summary;
  return (
    <aside
      aria-label={copy.title}
      aria-busy={updating}
      className="flex flex-col gap-3.5 rounded-hero bg-line p-7 lg:sticky lg:top-28 lg:w-80 lg:shrink-0"
    >
      <h3 className="m-0 text-heading font-extrabold">{copy.title}</h3>
      {quote ? (
        <Prices quote={quote} />
      ) : (
        !failed && <p className="m-0">{copy.empty}</p>
      )}
      {updating && (
        <span role="status" className="text-caption text-ink-body">
          {copy.updating}
        </span>
      )}
      {failed && (
        <Alert
          tone="danger"
          size="sm"
          {...(quote ? copy.failed : copy.failedFirst)}
        />
      )}
      {cartAction}
      <span className="text-center text-caption text-ink-soft">{copy.vat}</span>
    </aside>
  );
}

function Prices({ quote: { regularTotal, full, price } }: { quote: BoxQuote }) {
  const copy = BOX_EDITOR_COPY.summary;
  return (
    <>
      <Row label={copy.regular} value={formatPrice(regularTotal)} />
      {price.percent > 0 && (
        <Row
          label={copy.discount(price.percent)}
          value={`−${formatPrice(price.discount)}`}
          tone="discount"
        />
      )}
      <Row
        label={copy.final}
        value={formatPrice(price.finalPrice)}
        tone="final"
      />
      {!full && <p className="m-0 text-body text-ink-body">{copy.notFull}</p>}
      {full && price.next && (
        <p className="m-0 text-body font-bold text-brand">
          {copy.next(price.next.add, price.next.percent)}
        </p>
      )}
    </>
  );
}

function Row({
  label,
  value,
  tone = 'regular',
}: {
  label: string;
  value: string;
  tone?: RowTone;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={ROW_TONE[tone].label}>{label}</span>
      <span className={ROW_TONE[tone].value}>{value}</span>
    </div>
  );
}
