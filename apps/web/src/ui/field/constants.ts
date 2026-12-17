import { cva } from 'class-variance-authority';

/**
 * `md` is the shop's compact field (filters, search); `lg` is a standalone
 * form's (login, sign-up): a taller box, larger text, a lighter label.
 */
export const fieldStackVariants = cva('flex flex-col', {
  variants: { size: { md: 'gap-2', lg: 'gap-1.5' } },
  defaultVariants: { size: 'md' },
});

/** The label turns danger ink while its value is refused. */
export const fieldLabelVariants = cva('text-body', {
  variants: {
    size: { md: 'font-bold', lg: 'font-semibold' },
    invalid: { true: 'text-danger-ink', false: '' },
  },
  defaultVariants: { size: 'md', invalid: false },
});

/** A label above its control(s): the layout and label look every field shares. */
export const fieldStackClass = fieldStackVariants();

export const fieldLabelClass = fieldLabelVariants();

/** The box of a text input or select. */
export const fieldControlClass =
  'h-11 w-full rounded-xl border border-line-strong bg-white px-3.5 text-body text-ink focus:border-brand disabled:cursor-not-allowed disabled:bg-disabled';

/** The box, by size; a refused value gets a 2px danger border on a washed background. */
export const fieldControlVariants = cva(fieldControlClass, {
  variants: {
    size: { md: '', lg: 'h-12 text-control' },
    invalid: {
      true: 'border-2 border-danger-line bg-danger-wash focus:border-danger-line',
      false: '',
    },
  },
  defaultVariants: { size: 'md', invalid: false },
});

/** Why the value was refused, under the control, after a small circle-! icon. */
export const fieldErrorClass =
  'm-0 flex items-center gap-1.5 text-message font-semibold text-danger-ink';
