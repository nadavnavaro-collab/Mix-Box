import {
  PLACEHOLDER_CARDS,
  stepMarkVariants,
  stepStatus,
  stepTextVariants,
} from './constants';

export type SearchStepsProps = {
  /** What the search does, in order. */
  steps: readonly string[];
  /** The step running now; the ones before it are done. */
  current: number;
};

/** The search at work: its steps, then placeholder cards where the picks will be. */
export function SearchSteps({ steps, current }: SearchStepsProps) {
  return (
    <div className="flex flex-col gap-4">
      <ol className="m-0 flex list-none flex-col gap-2.5 rounded-card bg-white p-4">
        {steps.map((step, index) => {
          const status = stepStatus(index, current);
          return (
            <li
              key={step}
              aria-current={status === 'current' ? 'step' : undefined}
              className="flex items-center gap-2.5"
            >
              <span aria-hidden="true" className={stepMarkVariants({ status })}>
                {status === 'done' && '✓'}
              </span>
              <span className={stepTextVariants({ status })}>{step}</span>
            </li>
          );
        })}
      </ol>
      {/* The same grid as the picks, so nothing jumps when they come */}
      <div
        data-placeholders
        aria-hidden="true"
        className="grid gap-3 sm:grid-cols-3"
      >
        {PLACEHOLDER_CARDS.map((card) => (
          <div
            key={card}
            className="shimmer h-44 rounded-card motion-safe:animate-shimmer"
          />
        ))}
      </div>
    </div>
  );
}
