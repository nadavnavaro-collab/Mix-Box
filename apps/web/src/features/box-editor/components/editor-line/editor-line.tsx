import type {
  BoxItem,
  BoxOption,
  ProductSummary,
  Variant,
} from '@mixbox/contracts';
import { useState } from 'react';
import { PRODUCT_COPY } from '../../../../components/copy';
import { BoxItemRow } from '../../../../components/box-item-row';
import { QuantityStepper } from '../../../../components/quantity-stepper';
import { VariantSelector } from '../../../../components/variant-selector';
import { Button } from '../../../../ui/button';
import { BOX_EDITOR_COPY } from '../../copy';
import { ProductPickRow } from '../product-pick-row';

export type EditorLineProps = {
  item: BoxItem;
  /** Every size of the product; with one size there is nothing to choose. */
  sizes: Variant[];
  /** The engine's other ways to make up the rest, cheapest first. */
  options: BoxOption[];
  /**
   * Products of the same kind the shopper may switch to; undefined while they
   * load, which happens only once "החלפה" is opened (`onReplaceOpen`).
   */
  alternatives: ProductSummary[] | undefined;
  /** "החלפה" was opened: the caller loads the alternatives now. */
  onReplaceOpen?: () => void;
  onPackages: (packages: number) => void;
  /** Another size of the product (→ `changeSize`). */
  onSize: (variantId: number) => void;
  onOption: (option: BoxOption) => void;
  /** Another product, in its default size (→ `replace`). */
  onReplace: (variantId: number) => void;
  /** Also what − does at one package; the editor asks first when it's the group's last. */
  onRemove: () => void;
};

/** One item of the box with everything the shopper can change about it. */
export function EditorLine({
  item,
  sizes,
  options,
  alternatives,
  onPackages,
  onSize,
  onOption,
  onReplace,
  onRemove,
  onReplaceOpen,
}: EditorLineProps) {
  const copy = BOX_EDITOR_COPY.line;
  const [replacing, setReplacing] = useState(false);
  const { productName: name, variant, packages } = item;

  return (
    <div className="flex flex-col gap-3 border-t border-line py-4 first:border-t-0">
      <BoxItemRow item={item} group={item.group}>
        {sizes.length > 1 && (
          <VariantSelector
            variants={sizes}
            selectedId={variant.id}
            onSelect={(size) => onSize(size.id)}
            label={PRODUCT_COPY.chooseSize(name)}
            size="sm"
          />
        )}
        <QuantityStepper
          value={packages}
          max={variant.inStock}
          onChange={onPackages}
          onRemove={onRemove}
          name={`${name} ${variant.label}`}
        />
      </BoxItemRow>

      {options.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-caption">
          <span className="text-ink-soft">{copy.or}</span>
          {options.map((option) => (
            <Button
              key={option.productName}
              variant="ghost"
              size="sm"
              aria-label={copy.optionLabel(option.productName, option.total)}
              onClick={() => onOption(option)}
            >
              {copy.option(option.productName, option.total)}
            </Button>
          ))}
        </div>
      )}

      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={replacing}
          aria-label={
            replacing ? copy.closeReplaceLabel(name) : copy.replaceLabel(name)
          }
          onClick={() => {
            if (!replacing) onReplaceOpen?.();
            setReplacing(!replacing);
          }}
        >
          {replacing ? copy.closeReplace : copy.replace}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={copy.removeLabel(name)}
          onClick={onRemove}
        >
          {copy.remove}
        </Button>
      </div>

      {replacing && (
        <div className="flex flex-col gap-2 rounded-card bg-surface p-3">
          <span className="text-caption font-bold">
            {copy.replaceWith(name)}
          </span>
          {alternatives === undefined ? (
            <span role="status" className="text-caption text-ink-soft">
              {copy.loadingAlternatives}
            </span>
          ) : alternatives.length === 0 ? (
            <span className="text-caption text-ink-soft">
              {copy.noAlternatives}
            </span>
          ) : (
            alternatives.map((product) => (
              <ProductPickRow
                key={product.id}
                product={product}
                actionLabel={copy.pick}
                actionName={copy.alternativeLabel}
                onPick={(variantId) => {
                  setReplacing(false);
                  onReplace(variantId);
                }}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
