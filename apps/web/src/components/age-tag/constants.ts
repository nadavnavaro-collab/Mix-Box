import { cva } from 'class-variance-authority';

export const ageTagVariants = cva('bg-ink font-extrabold text-white', {
  variants: {
    size: {
      sm: 'rounded-full px-1.5 py-px text-micro font-bold',
      lg: 'flex size-10 shrink-0 items-center justify-center rounded-full text-caption',
    },
  },
  defaultVariants: { size: 'sm' },
});
