import { cva } from 'class-variance-authority';

export const productImageVariants = cva('block bg-white', {
  variants: {
    size: {
      sm: 'size-14 rounded-lg p-1',
      md: 'size-28 rounded-2xl p-2',
      lg: 'size-72 rounded-3xl p-5 sm:size-96',
    },
    dimmed: { true: 'opacity-45 grayscale-60', false: '' },
    fallback: {
      true: 'flex items-center justify-center font-display text-section font-extrabold text-brand',
      false: 'object-contain',
    },
  },
  defaultVariants: { dimmed: false, fallback: false },
});
