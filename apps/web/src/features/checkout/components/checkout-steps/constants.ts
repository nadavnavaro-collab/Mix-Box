import { cva } from 'class-variance-authority';

/** Where a step stands: done, the one on screen, or still ahead. */
export const stepVariants = cva(
  'flex min-h-11 items-center gap-2 rounded-full py-2 ps-2.5 pe-3.5 text-body font-semibold',
  {
    variants: {
      status: {
        done: 'bg-brand-soft text-brand-deep',
        current: 'bg-brand text-white',
        ahead: 'border border-line bg-white text-ink-soft',
      },
    },
  },
);

export const stepMarkVariants = cva(
  'flex size-6 items-center justify-center rounded-full text-caption font-extrabold',
  {
    variants: {
      status: {
        done: 'bg-brand text-white',
        current: 'bg-white text-brand',
        ahead: 'bg-surface text-ink-soft',
      },
    },
  },
);
