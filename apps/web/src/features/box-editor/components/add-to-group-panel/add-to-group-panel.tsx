import type { ProductSummary } from '@mixbox/contracts';
import { Button } from '../../../../ui/button';
import { TextLink } from '../../../../ui/text-link';
import { BOX_EDITOR_COPY } from '../../copy';
import { ProductPickRow } from '../product-pick-row';

export type AddToGroupPanelProps = {
  /** The group's name as its heading shows it ("משחקים"). */
  groupLabel: string;
  /**
   * Products of the group the viewer may see, in stock and not in the box yet;
   * undefined while they load.
   */
  products: ProductSummary[] | undefined;
  /** The shop on the group's category. */
  shopHref: string;
  /** Adds the product in its default size (→ `add`). */
  onAdd: (variantId: number) => void;
  onClose: () => void;
};

/** The "+ הוספה" panel of one group: more of its products, and the full shop. */
export function AddToGroupPanel({
  groupLabel,
  products,
  shopHref,
  onAdd,
  onClose,
}: AddToGroupPanelProps) {
  const copy = BOX_EDITOR_COPY.add;
  return (
    <div
      role="region"
      aria-label={copy.openLabel(groupLabel)}
      className="flex flex-col gap-3 rounded-card bg-surface p-4"
    >
      <div className="flex items-center justify-between">
        <span className="text-body font-bold">{copy.title(groupLabel)}</span>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {copy.close}
        </Button>
      </div>
      {products === undefined ? (
        <span role="status" className="text-caption text-ink-soft">
          {copy.loading}
        </span>
      ) : products.length === 0 ? (
        <span className="text-caption text-ink-soft">{copy.noMore}</span>
      ) : (
        products.map((product) => (
          <ProductPickRow
            key={product.id}
            product={product}
            actionLabel={copy.add}
            actionName={copy.addLabel}
            onPick={onAdd}
          />
        ))
      )}
      <TextLink to={shopHref} className="self-start text-caption">
        {copy.toShop}
      </TextLink>
    </div>
  );
}
