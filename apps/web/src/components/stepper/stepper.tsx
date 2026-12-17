import type { VariantProps } from 'class-variance-authority';
import { Button } from '../../ui/button';
import { stepperValueVariants } from './constants';

export type StepperLabels = {
  /** The + button's name. */
  more: string;
  /** The − button's name. */
  less: string;
  /** How the value is announced ("4 יחידות"). */
  count: (value: number) => string;
  /** Shown under the value; the announcement already says it. */
  unit?: string;
};

export type StepperProps = {
  value: number;
  /** − stops here. */
  min: number;
  /** + stops here; without it there is no upper limit. */
  max?: number;
  onChange: (value: number) => void;
  /** Shows the value without changing it. */
  disabled?: boolean;
  labels: StepperLabels;
} & VariantProps<typeof stepperValueVariants>;

/** The store's one − / + control. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  disabled = false,
  labels,
  size,
}: StepperProps) {
  const atMin = value <= min;
  const atMax = max !== undefined && value >= max;
  return (
    <div className="flex items-center gap-3 rounded-card border border-line bg-surface px-2 py-1.5">
      <Button
        variant="secondary"
        size="icon"
        aria-label={labels.more}
        disabled={disabled || atMax}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
      <div className="flex min-w-8 flex-col items-center">
        <output
          aria-live="polite"
          aria-label={labels.count(value)}
          className={stepperValueVariants({ size })}
        >
          {value}
        </output>
        {labels.unit && (
          <span aria-hidden="true" className="mt-1 text-caption text-ink-soft">
            {labels.unit}
          </span>
        )}
      </div>
      <Button
        variant="secondary"
        size="icon"
        aria-label={labels.less}
        disabled={disabled || atMin}
        onClick={() => onChange(value - 1)}
      >
        −
      </Button>
    </div>
  );
}
