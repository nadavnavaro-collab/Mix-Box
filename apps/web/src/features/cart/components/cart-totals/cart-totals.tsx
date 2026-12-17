import type { CartTotals as Totals } from '@mixbox/contracts';
import { useId } from 'react';
import { PriceRow } from '../../../../components/price-row';
import { routes } from '../../../../lib/routes';
import { Alert } from '../../../../ui/alert';
import { Button } from '../../../../ui/button';
import { ButtonLink } from '../../../../ui/button-link';
import { CART_COPY } from '../../copy';

export type CartTotalsProps = {
  totals: Totals;
  /** Some line has an issue, so it is left out of the sums and checkout waits. */
  hasIssues: boolean;
};

export function CartTotals({ totals, hasIssues }: CartTotalsProps) {
  const copy = CART_COPY.totals;
  const waitsId = useId();
  return (
    <aside
      aria-label={copy.title}
      className="flex flex-col gap-3.5 rounded-hero bg-line p-7 lg:sticky lg:top-28 lg:w-80 lg:shrink-0"
    >
      <h2 className="m-0 text-heading font-extrabold">{copy.title}</h2>
      <PriceRow label={copy.regular} amount={totals.regularTotal} />
      {totals.discount > 0 && (
        <PriceRow
          label={copy.discount}
          amount={totals.discount}
          tone="discount"
        />
      )}
      <PriceRow label={copy.final} amount={totals.finalTotal} tone="final" />
      {hasIssues && (
        <p className="m-0 text-body text-ink-body">{copy.issuesLeftOut}</p>
      )}
      {hasIssues ? (
        <>
          {/* A disabled button, not a link: a link can't be disabled */}
          <Button size="lg" disabled aria-describedby={waitsId}>
            {copy.checkout}
          </Button>
          <Alert
            id={waitsId}
            tone="warning"
            size="sm"
            title={copy.checkoutWaits}
          />
        </>
      ) : (
        <ButtonLink size="lg" to={routes.checkout()}>
          {copy.checkout}
        </ButtonLink>
      )}
      <span className="text-center text-caption text-ink-soft">{copy.vat}</span>
    </aside>
  );
}
