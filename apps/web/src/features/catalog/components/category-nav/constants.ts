import { cva } from 'class-variance-authority';

export const categoryItemVariants = cva(
  'flex min-h-11 shrink-0 cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 text-start text-body',
  {
    variants: {
      selected: {
        true: 'bg-brand font-bold text-white',
        false: 'bg-white text-ink hover:text-brand md:bg-transparent',
      },
    },
  },
);

export const categoryCountVariants = cva('text-caption', {
  variants: {
    selected: { true: 'text-white/80', false: 'text-ink-soft' },
  },
});
