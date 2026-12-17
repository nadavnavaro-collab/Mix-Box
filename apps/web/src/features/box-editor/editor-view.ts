import {
  type BoxDetail,
  BoxGroup,
  type BoxItem,
  type BoxLine,
  type BoxOption,
  type ProductSummary,
} from '@mixbox/contracts';
import type { BoxEditorAction, EditedLines } from './reducer';

/** The shopper changed something since the box was packed. */
export const isEdited = (lines: EditedLines, packed: EditedLines) =>
  lines.length !== packed.length ||
  lines.some(
    (line, index) =>
      line.variantId !== packed[index].variantId ||
      line.packages !== packed[index].packages,
  );

/**
 * One of the engine's other ways to make up a short line, as a `swap`: the
 * line keeps its first `kept` items (the recipe product's own stock, none when
 * it sold out) and what follows becomes the option's items.
 *
 * One item for one (a substitute for another substitute), the option takes the
 * shopper's current packages of the item it replaces, which the reducer caps
 * at the option's stock; any other shape, or an item the shopper already
 * removed, keeps the engine's quantities.
 */
export const optionSwap = (
  line: BoxLine,
  option: BoxOption,
  lines: EditedLines,
): BoxEditorAction => {
  const madeUp = line.items.slice(line.kept);
  const edited =
    madeUp.length === 1 && option.items.length === 1
      ? lines.find((edit) => edit.variantId === madeUp[0].variant.id)?.packages
      : undefined;
  return {
    type: 'swap',
    remove: madeUp.map((item) => item.variant.id),
    add: option.items.map((item) => ({
      variantId: item.variant.id,
      packages: edited ?? item.packages,
      inStock: item.variant.inStock,
    })),
  };
};

/**
 * The stock of a size picked from a product list ("החלפה", "+ הוספה" report
 * only the size): none when the list doesn't have it, so the pick is refused.
 */
export const stockOf = (products: ProductSummary[], variantId: number) =>
  products
    .flatMap((product) => product.variants)
    .find((variant) => variant.id === variantId)?.inStock ?? 0;

/** Products that may still go in: in stock, and not already in the box. */
export const notInBox = (products: ProductSummary[], items: BoxItem[]) => {
  const inBox = new Set(items.map((item) => item.productId));
  return products.filter(
    (product) => product.isInStock && !inBox.has(product.id),
  );
};

/**
 * What may replace an item: products of its category, the same subcategory
 * first (closest to what was packed), each part keeping the catalog order.
 */
export const sameKindFirst = (
  products: ProductSummary[],
  subcategory: string,
) => [
  ...products.filter((product) => product.subcategory.urlName === subcategory),
  ...products.filter((product) => product.subcategory.urlName !== subcategory),
];

/** Where an item came from in the packed box: its line, to show the line's notices and options. */
export const packedLineOf = (box: BoxDetail, variantId: number) =>
  box.lines.find((line) =>
    line.items.some((item) => item.variant.id === variantId),
  );

/**
 * The edited box's items by core group, in the order the shopper sees them.
 * Each line shows the quote's item, else the packed one; a size the quote
 * hasn't priced yet waits for it. The group is the item's own.
 */
export function itemsByGroup(
  lines: EditedLines,
  quoted: BoxItem[],
  packed: BoxItem[],
): Record<BoxGroup, BoxItem[]> {
  const known = new Map(
    [...packed, ...quoted].map((item) => [item.variant.id, item]),
  );
  const groups = Object.fromEntries(
    Object.values(BoxGroup).map((group) => [group, [] as BoxItem[]]),
  ) as Record<BoxGroup, BoxItem[]>;
  for (const line of lines) {
    const item = known.get(line.variantId);
    // The line's own total follows at once; the box's price waits for the quote
    if (item) {
      groups[item.group].push({
        ...item,
        packages: line.packages,
        total: item.variant.price * line.packages,
      });
    }
  }
  return groups;
}
