import {
  type FulfillmentMethod,
  FulfillmentMethod as Method,
  type FulfillmentPreview,
} from '@mixbox/contracts';
import { type FormEvent, useRef, useState } from 'react';
import { Button } from '../../../../ui/button';
import { focusField } from '../../../../lib/focus-field';
import { Checkbox } from '../../../../ui/checkbox';
import {
  FormErrorSummary,
  type InvalidField,
} from '../../../../ui/form-error-summary';
import { TextField } from '../../../../ui/text-field';
import { CHECKOUT_COPY } from '../../copy';
import {
  FULFILLMENT_FIELDS,
  FULFILLMENT_MAX_LENGTH,
  type FulfillmentErrors,
  type FulfillmentField,
  type FulfillmentValues,
  validateFulfillment,
} from '../../fulfillment-form';
import { stepClass, stepTitleClass } from '../../constants';
import { methodCardClass, methodRadioClass } from './constants';

export type FulfillmentStepProps = {
  values: FulfillmentValues;
  onChange: (values: FulfillmentValues) => void;
  preview: FulfillmentPreview;
  /** The cart's final total, without delivery, in agorot. */
  cartTotal: number;
  onNext: () => void;
};

/** What `autocomplete` asks the browser for, per field. */
const AUTOCOMPLETE = {
  city: 'address-level2',
  street: 'address-line1',
  buildingNumber: 'address-line2',
  apartment: 'off',
  floor: 'off',
  notes: 'off',
  phone: 'tel',
} as const satisfies Record<FulfillmentField, string>;

const REQUIRED: readonly FulfillmentField[] = [
  'city',
  'street',
  'buildingNumber',
  'phone',
];

/**
 * Step 2: free pickup by default, or home delivery with an address (the
 * profile's, to start with); a contact phone either way. Submitting checks
 * every field, shows each error under it and sums them up above the form,
 * where the summary takes focus and links to each.
 */
export function FulfillmentStep({
  values,
  onChange,
  preview,
  cartTotal,
  onNext,
}: FulfillmentStepProps) {
  const copy = CHECKOUT_COPY.fulfillment;
  const [errors, setErrors] = useState<FulfillmentErrors>({});
  const [failedSubmits, setFailedSubmits] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const delivery = values.method === Method.DELIVERY;
  const freeDelivery = preview.delivery.fee === 0;
  // Delivery is free strictly above the threshold: "more than" the missing amount
  const missingForFree = preview.freeDeliveryAbove - cartTotal;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateFulfillment(values);
    setErrors(found);
    if (!FULFILLMENT_FIELDS.some((name) => found[name])) {
      onNext();
      return;
    }
    // The summary above the form shows again and takes focus
    setFailedSubmits((count) => count + 1);
  }

  const invalid = FULFILLMENT_FIELDS.filter((name) => errors[name]).map(
    (name): InvalidField => ({ name, label: copy[name] }),
  );

  const chooseMethod = (method: FulfillmentMethod) => {
    setErrors({});
    onChange({ ...values, method });
  };

  const field = (name: FulfillmentField) => {
    const kind = errors[name];
    return {
      name,
      label: copy[name],
      value: values[name],
      required: REQUIRED.includes(name),
      autoComplete: AUTOCOMPLETE[name],
      fieldSize: 'lg' as const,
      error: kind && CHECKOUT_COPY.fieldError(name, kind),
      onChange: (event: { target: { value: string } }) => {
        onChange({ ...values, [name]: event.target.value });
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="checkout-fulfillment"
      className={stepClass}
    >
      <h1 id="checkout-fulfillment" className={stepTitleClass}>
        {copy.title}
      </h1>
      <p className="m-0 text-body text-ink-soft">{copy.intro}</p>
      <FormErrorSummary
        fields={invalid}
        onPick={(name) => focusField(formRef.current, name)}
        showKey={failedSubmits}
      />
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="sr-only">{copy.methodLabel}</legend>
        <label className={methodCardClass}>
          <input
            type="radio"
            name="method"
            value={Method.PICKUP}
            checked={!delivery}
            onChange={() => chooseMethod(Method.PICKUP)}
            className={methodRadioClass}
          />
          <span className="flex flex-col gap-1">
            <span className="text-lead font-bold">{copy.pickup}</span>
            <span className="text-body text-ink-soft">
              {copy.pickupNote(preview.pickupPoint)}
            </span>
          </span>
        </label>
        <label className={methodCardClass}>
          <input
            type="radio"
            name="method"
            value={Method.DELIVERY}
            checked={delivery}
            onChange={() => chooseMethod(Method.DELIVERY)}
            className={methodRadioClass}
          />
          <span className="flex flex-col gap-1">
            <span className="text-lead font-bold">{copy.delivery}</span>
            <span className="text-body text-ink-soft">
              {freeDelivery
                ? copy.deliveryFree(preview.freeDeliveryAbove)
                : copy.deliveryFee(
                    preview.delivery.fee,
                    preview.freeDeliveryAbove,
                  )}
            </span>
            {!freeDelivery && (
              <span className="text-body font-semibold text-success">
                {copy.freeHint(missingForFree)}
              </span>
            )}
          </span>
        </label>
      </fieldset>
      {delivery ? (
        <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
          <legend className="mb-3 text-lead font-bold">
            {copy.addressTitle}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              {...field('city')}
              maxLength={FULFILLMENT_MAX_LENGTH.city}
            />
            <TextField
              {...field('street')}
              maxLength={FULFILLMENT_MAX_LENGTH.street}
            />
            <TextField
              {...field('buildingNumber')}
              maxLength={FULFILLMENT_MAX_LENGTH.buildingNumber}
            />
            <TextField
              {...field('apartment')}
              maxLength={FULFILLMENT_MAX_LENGTH.apartment}
            />
            <TextField
              {...field('floor')}
              maxLength={FULFILLMENT_MAX_LENGTH.floor}
            />
            <TextField
              {...field('notes')}
              maxLength={FULFILLMENT_MAX_LENGTH.notes}
            />
          </div>
          <Checkbox
            label={copy.saveAddress}
            checked={values.saveAddress}
            onChange={(saveAddress) => onChange({ ...values, saveAddress })}
          />
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1 rounded-card bg-surface px-4 py-3.5">
          <span className="text-body font-bold">
            {copy.pickupPoint(preview.pickupPoint)}
          </span>
          <span className="text-body text-ink-soft">{copy.pickupText}</span>
        </div>
      )}
      <TextField
        {...field('phone')}
        type="tel"
        dir="ltr"
        inputMode="tel"
        placeholder={copy.phonePlaceholder}
      />
      <Button type="submit" size="lg" className="self-start">
        {copy.next}
      </Button>
    </form>
  );
}
