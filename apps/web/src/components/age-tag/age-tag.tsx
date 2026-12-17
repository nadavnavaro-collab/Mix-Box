import type { VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';
import { PRODUCT_COPY } from '../copy';
import { ageTagVariants } from './constants';

export type AgeTagProps = VariantProps<typeof ageTagVariants> & {
  className?: string;
};

/** The "18+" mark: small next to a product name, large in the 18+ banner. */
export function AgeTag({ size, className }: AgeTagProps) {
  return (
    <span dir="ltr" className={cn(ageTagVariants({ size }), className)}>
      {PRODUCT_COPY.ageTag}
    </span>
  );
}
