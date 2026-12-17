import { cva } from 'class-variance-authority';

export const badgeVariants = cva(
  'rounded-full px-2.5 py-1 text-caption font-bold',
  {
    variants: {
      tone: {
        success: 'bg-white text-success',
        muted: 'bg-disabled text-disabled-ink',
        brand: 'bg-line text-brand-dark',
      },
    },
  },
);
