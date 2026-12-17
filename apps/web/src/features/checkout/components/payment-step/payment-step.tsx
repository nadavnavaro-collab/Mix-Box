import { type FormEvent, useRef, useState } from 'react';
import { focusField } from '../../../../lib/focus-field';
import { Alert } from '../../../../ui/alert';
import { Button } from '../../../../ui/button';
import { TextField } from '../../../../ui/text-field';
import {
  CARD_FIELDS,
  type CardErrors,
  type CardValues,
  emptyCard,
  validateCard,
} from '../../card';
import { CHECKOUT_COPY, type CheckoutMessage } from '../../copy';
import { stepClass, stepTitleClass } from '../../constants';

export type PaymentStepProps = {
  /** What the customer pays, delivery included, in agorot. */
  total: number;
  /** The order is on its way: the button stays locked. */
  pending: boolean;
  /** Why the last try didn't go through. */
  failure?: CheckoutMessage;
  /** Takes nothing: the card never leaves this component. */
  onPay: () => void;
};

const AUTOCOMPLETE = {
  number: 'cc-number',
  expiry: 'cc-exp',
  cvv: 'cc-csc',
} as const satisfies Record<keyof CardValues, string>;

/**
 * Step 4, a simulated payment. The card is checked for format here and kept
 * only in this component's state: it is never sent, stored or logged, and it
 * is gone when the step closes.
 */
export function PaymentStep({
  total,
  pending,
  failure,
  onPay,
}: PaymentStepProps) {
  const copy = CHECKOUT_COPY.payment;
  const [card, setCard] = useState<CardValues>(emptyCard);
  const [errors, setErrors] = useState<CardErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const found = validateCard(card, new Date());
    setErrors(found);
    const first = CARD_FIELDS.find((name) => found[name]);
    if (!first) {
      onPay();
      return;
    }
    focusField(formRef.current, first);
  }

  const field = (name: keyof CardValues) => {
    const kind = errors[name];
    return {
      name,
      label: copy[name],
      value: card[name],
      required: true,
      autoComplete: AUTOCOMPLETE[name],
      inputMode: 'numeric' as const,
      dir: 'ltr',
      fieldSize: 'lg' as const,
      error: kind && CHECKOUT_COPY.cardError(name, kind),
      onChange: (event: { target: { value: string } }) => {
        setCard((current) => ({ ...current, [name]: event.target.value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="checkout-payment"
      className={stepClass}
    >
      <h1 id="checkout-payment" className={stepTitleClass}>
        {copy.title}
      </h1>
      <p className="m-0 rounded-xl bg-highlight px-3.5 py-2.5 text-body font-semibold text-promo-ink">
        {copy.simulated}
      </p>
      {failure && <Alert tone="danger" focusOnShow {...failure} />}
      <TextField {...field('number')} maxLength={23} />
      <div className="grid grid-cols-2 gap-4">
        <TextField {...field('expiry')} maxLength={5} placeholder="MM/YY" />
        <TextField {...field('cvv')} maxLength={4} />
      </div>
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        aria-busy={pending}
        className="self-stretch"
      >
        {pending ? copy.paying : copy.pay(total)}
      </Button>
      <span className="text-caption text-ink-soft">{copy.locks}</span>
    </form>
  );
}
