import type { Variant } from '@mixbox/contracts';
import type { VariantProps } from 'class-variance-authority';
import { variantState } from '../../lib/variants';
import { PRODUCT_COPY } from '../copy';
import { variantChipVariants } from './constants';

export type VariantSelectorProps = {
  variants: Variant[];
  selectedId: number;
  onSelect: (variant: Variant) => void;
  /** Accessible name of the group, e.g. "בחירת גודל: קולה". */
  label: string;
} & Pick<VariantProps<typeof variantChipVariants>, 'size'>;

/**
 * Size chips, shared by the Shop card, the product page and (later) the box
 * editor. A sold-out size is shown but can't be picked.
 */
export function VariantSelector({
  variants,
  selectedId,
  onSelect,
  label,
  size,
}: VariantSelectorProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {variants.map((variant) => {
        const state = variantState(variant, selectedId);
        return (
          <button
            key={variant.id}
            type="button"
            aria-pressed={state === 'selected'}
            aria-label={
              state === 'soldOut'
                ? PRODUCT_COPY.soldOutSize(variant.label)
                : variant.label
            }
            disabled={state === 'soldOut'}
            onClick={() => onSelect(variant)}
            className={variantChipVariants({ size, state })}
          >
            {variant.label}
          </button>
        );
      })}
    </div>
  );
}
