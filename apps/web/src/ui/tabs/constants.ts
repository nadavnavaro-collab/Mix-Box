import { cva } from 'class-variance-authority';

/** A segmented control: the tabs sit on a soft track, the selected one raised. */
export const tabListClass = 'flex gap-1 rounded-segment bg-brand-soft p-1';

export const tabVariants = cva(
  'h-11 flex-1 cursor-pointer rounded-tab text-control font-bold transition-colors',
  {
    variants: {
      selected: {
        true: 'bg-white text-brand shadow-tab',
        false: 'bg-transparent text-ink-soft hover:text-brand',
      },
    },
  },
);

/** The arrow that moves to the next tab, by reading direction. */
export const NEXT_KEY = { rtl: 'ArrowLeft', ltr: 'ArrowRight' } as const;
export const PREVIOUS_KEY = { rtl: 'ArrowRight', ltr: 'ArrowLeft' } as const;
