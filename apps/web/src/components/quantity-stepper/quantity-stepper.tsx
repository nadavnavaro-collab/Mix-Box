import { Stepper } from '../stepper';
import { QUANTITY_COPY } from '../copy';

export type QuantityStepperProps = {
  value: number;
  /** The stock: + stops here, and says how many there are. */
  max: number;
  onChange: (value: number) => void;
  /** − at one: the caller removes the item (and may ask first). */
  onRemove: () => void;
  /** What is counted, for the buttons' names ("קולה 1.5 ל׳"). */
  name: string;
  /** Shows the quantity without changing it (a change is saving). */
  disabled?: boolean;
  /** Says "only N left" at the stock; off when the caller already says it. */
  stockHint?: boolean;
};

/**
 * − / + for a quantity, capped at the stock, where − at one removes. Above
 * the stock (it ran low since), − comes down to the stock in one step.
 */
export function QuantityStepper({
  value,
  max,
  onChange,
  onRemove,
  name,
  disabled,
  stockHint = true,
}: QuantityStepperProps) {
  const copy = QUANTITY_COPY;
  const change = (next: number) => {
    const target = next < value && value > max ? max : next;
    if (target > 0) onChange(target);
    else onRemove();
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <Stepper
        value={value}
        /** Stepping to zero is a removal, not a quantity. */
        min={0}
        max={max}
        disabled={disabled}
        onChange={change}
        labels={{
          more: copy.more(name),
          less: copy.less(name),
          count: copy.count,
        }}
      />
      {stockHint && value >= max && (
        <span className="text-caption text-danger">{copy.onlyLeft(max)}</span>
      )}
    </div>
  );
}
