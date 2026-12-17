import { cva } from 'class-variance-authority';
import type { VariantState } from '../../../../lib/variants';

export const thumbnailVariants = cva(
  'rounded-xl border-2 enabled:cursor-pointer disabled:cursor-not-allowed',
  {
    variants: {
      state: {
        selected: 'border-brand',
        available: 'border-line',
        soldOut: 'border-line',
      } satisfies Record<VariantState, string>,
    },
  },
);
