import { cva } from 'class-variance-authority';

/** The value between − and +: the editor's line, or the box page's main question. */
export const stepperValueVariants = cva('leading-none font-extrabold', {
  variants: { size: { md: 'text-lead', lg: 'text-section' } },
  defaultVariants: { size: 'md' },
});
