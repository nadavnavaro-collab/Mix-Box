import { CHECKOUT_COPY } from '../../copy';
import { CHECKOUT_STEPS, type CheckoutStep } from '../../checkout-state';
import { stepMarkVariants, stepVariants } from './constants';

export type CheckoutStepsProps = { current: CheckoutStep };

const statusOf = (index: number, currentIndex: number) => {
  if (index < currentIndex) return 'done';
  return index === currentIndex ? 'current' : 'ahead';
};

/** The four steps, the current one marked for screen readers too. */
export function CheckoutSteps({ current }: CheckoutStepsProps) {
  const currentIndex = CHECKOUT_STEPS.indexOf(current);
  return (
    <ol
      aria-label={CHECKOUT_COPY.stepsLabel}
      className="m-0 flex list-none flex-wrap gap-2 p-0"
    >
      {CHECKOUT_STEPS.map((step, index) => {
        const status = statusOf(index, currentIndex);
        return (
          <li
            key={step}
            aria-current={status === 'current' ? 'step' : undefined}
            className={stepVariants({ status })}
          >
            <span aria-hidden="true" className={stepMarkVariants({ status })}>
              {status === 'done' ? '✓' : index + 1}
            </span>
            {CHECKOUT_COPY.steps[step]}
            {status === 'done' && (
              <span className="sr-only">{` · ${CHECKOUT_COPY.stepDone}`}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
