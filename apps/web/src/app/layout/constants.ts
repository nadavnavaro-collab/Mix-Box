import { cva } from 'class-variance-authority';

export const navLinkVariants = cva('border-b-2 pb-1 no-underline', {
  variants: {
    active: {
      true: 'border-brand text-brand',
      false: 'border-transparent hover:text-brand',
    },
  },
});

/** The MIXBOX wordmark: dark on the white header, light on the footer. */
export const wordmarkVariants = {
  mix: cva('', {
    variants: { tone: { dark: 'text-brand-deep', light: 'text-white' } },
  }),
  box: cva('bg-linear-to-r bg-clip-text text-transparent', {
    variants: {
      tone: {
        dark: 'from-brand to-brand-pink',
        light: 'from-line-strong to-tile-games',
      },
    },
  }),
};
