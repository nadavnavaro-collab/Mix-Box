import { cva } from 'class-variance-authority';

/** Placeholder cards while searching: as many as the most picks (three). */
export const PLACEHOLDER_CARDS = [1, 2, 3] as const;

export type StepStatus = 'done' | 'current' | 'pending';

/** A step against the current one: before it is done, after it still waits. */
export function stepStatus(index: number, current: number): StepStatus {
  if (index < current) return 'done';
  return index === current ? 'current' : 'pending';
}

/** The round mark before a step: a check, a spinner, or an empty ring. */
export const stepMarkVariants = cva(
  'flex size-6 flex-none items-center justify-center rounded-full text-micro font-bold',
  {
    variants: {
      status: {
        done: 'bg-brand text-white',
        current: 'border-2 border-line border-t-brand motion-safe:animate-spin',
        pending: 'border border-line-strong',
      },
    },
  },
);

export const stepTextVariants = cva('text-body', {
  variants: {
    status: {
      done: 'text-ink-soft',
      current: 'font-semibold text-ink',
      pending: 'text-ink-soft',
    },
  },
});
