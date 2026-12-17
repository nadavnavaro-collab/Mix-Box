import type { BoxDetail } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { PriceTag } from '../price-tag';
import { BOX_COPY } from '../copy';

export type BoxSummaryProps = Pick<BoxDetail, 'regularTotal' | 'price'>;

/**
 * The packed box's price panel: regular price, box discount and final price;
 * the regular price only when the box is not full (no discount).
 */
export function BoxSummary({ regularTotal, price }: BoxSummaryProps) {
  const copy = BOX_COPY.summary;
  const discounted = price.percent > 0;
  return (
    <aside
      aria-label={copy.title}
      className="flex flex-col gap-3.5 rounded-hero bg-line p-7 lg:sticky lg:top-28 lg:w-80 lg:shrink-0"
    >
      <h3 className="m-0 text-heading font-extrabold">{copy.title}</h3>
      <Row label={copy.regular}>
        <PriceTag amount={regularTotal} />
      </Row>
      {discounted && (
        <>
          <Row label={copy.discount(price.percent)}>
            <span className="text-brand">
              −<PriceTag amount={price.discount} />
            </span>
          </Row>
          <Row label={copy.final}>
            <PriceTag amount={price.finalPrice} size="lg" />
          </Row>
        </>
      )}
      <span className="text-center text-caption text-ink-soft">{copy.vat}</span>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-lead font-bold">{label}</span>
      {children}
    </div>
  );
}
