import { cva } from 'class-variance-authority';

export const tabVariants = cva(
  'flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-2 px-4 py-3 text-center',
  {
    variants: {
      selected: {
        true: 'border-brand bg-surface text-ink',
        false: 'border-line bg-white text-ink hover:border-brand',
      },
    },
  },
);
