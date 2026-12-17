import { cva } from 'class-variance-authority';

export const priceTagVariants = cva('font-extrabold', {
  variants: { size: { md: 'text-price', lg: 'text-headline' } },
  defaultVariants: { size: 'md' },
});
