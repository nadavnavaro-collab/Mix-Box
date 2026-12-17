import { cva } from 'class-variance-authority';

export const pickVariants = cva(
  'flex cursor-pointer flex-col items-start gap-2 rounded-card border-2 bg-white p-4 text-start',
  {
    variants: {
      shown: {
        true: 'border-brand bg-surface',
        false: 'border-line hover:border-brand',
      },
    },
  },
);
