import { cva } from 'class-variance-authority';

/** While a new count loads, the last answer stays, faded. */
export const boxContentsVariants = cva(
  'flex flex-col gap-6 transition-opacity lg:flex-row lg:items-start',
  { variants: { busy: { true: 'opacity-60', false: '' } } },
);
