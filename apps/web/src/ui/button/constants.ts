import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'rounded-xl font-bold transition-colors enabled:cursor-pointer disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-ink',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white hover:bg-brand-dark',
        secondary:
          'border-2 border-brand bg-white text-brand hover:bg-surface disabled:border-disabled-line',
        /** A quiet text action inside a card ("החלפה", "הסרה", an offered option). */
        ghost: 'text-brand hover:bg-surface disabled:bg-transparent',
        /** On a dark picture (the Home hero): outlined in white. */
        inverse:
          'border-2 border-white bg-white/10 text-white hover:bg-white/20',
        /** A control floating on a picture (the hero video's pause). */
        overlay: 'bg-white/90 text-brand-deep hover:bg-white',
      },
      size: {
        sm: 'min-h-11 px-3 text-caption',
        md: 'h-11 px-5 text-body',
        lg: 'h-14 px-6 text-lead',
        /** A square for one character (− / +); its hit area reaches 44px. */
        icon: 'relative size-9 text-lead after:absolute after:-inset-1',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);
