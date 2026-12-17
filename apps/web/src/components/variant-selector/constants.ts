import { cva } from 'class-variance-authority';

export const variantChipVariants = cva('rounded-xl border-2 font-bold', {
  variants: {
    size: {
      sm: 'min-h-11 px-2.5 py-1 text-caption',
      md: 'min-h-12 px-4 py-1.5 text-body',
    },
    state: {
      selected: 'cursor-pointer border-brand bg-brand text-white',
      available:
        'cursor-pointer border-line-strong bg-white text-ink hover:border-brand',
      soldOut:
        'cursor-not-allowed border-dashed border-disabled-line bg-disabled text-disabled-ink line-through',
    },
  },
  defaultVariants: { size: 'sm' },
});
