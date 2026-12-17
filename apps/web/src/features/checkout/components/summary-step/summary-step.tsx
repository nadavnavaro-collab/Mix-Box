import { Button } from '../../../../ui/button';
import { Checkbox } from '../../../../ui/checkbox';
import { CHECKOUT_COPY } from '../../copy';
import { stepClass, stepTitleClass } from '../../constants';

export type SummaryStepProps = {
  /** How the order is received, in words: "משלוח עד הבית". */
  methodTitle: string;
  /** The pickup point or the delivery address, on one line. */
  methodLine: string;
  phone: string;
  marketingConsent: boolean;
  onMarketingConsent: (consent: boolean) => void;
  onChange: () => void;
  onNext: () => void;
};

/** Step 3: what was chosen, before the payment; the totals sit beside it. */
export function SummaryStep({
  methodTitle,
  methodLine,
  phone,
  marketingConsent,
  onMarketingConsent,
  onChange,
  onNext,
}: SummaryStepProps) {
  const copy = CHECKOUT_COPY.summary;
  return (
    <section aria-labelledby="checkout-summary" className={stepClass}>
      <h1 id="checkout-summary" className={stepTitleClass}>
        {copy.title}
      </h1>
      <dl className="m-0 flex flex-col gap-4 rounded-card border border-line px-5 py-4">
        <div className="flex flex-col gap-0.5">
          <dt className="text-caption text-ink-soft">{copy.method}</dt>
          <dd className="m-0 text-body font-bold">{methodTitle}</dd>
          <dd className="m-0 text-body">{methodLine}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-caption text-ink-soft">{copy.phone}</dt>
          <dd dir="ltr" className="m-0 self-start text-body font-bold">
            {phone}
          </dd>
        </div>
      </dl>
      <Checkbox
        label={copy.marketingConsent}
        checked={marketingConsent}
        onChange={onMarketingConsent}
      />
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={onNext}>
          {copy.next}
        </Button>
        <Button size="lg" variant="secondary" onClick={onChange}>
          {copy.change}
        </Button>
      </div>
    </section>
  );
}
