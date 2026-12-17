import type {
  BoxDetail,
  BoxItem,
  BoxLine,
  BoxPricing,
  BoxSummary,
} from '@mixbox/contracts';
import type { Product } from '../catalog/entities/product.entity';
import type { PackedBox, PackedItem } from './box-engine';
import { toBoxItem } from './box-item.mapper';
import type { Box } from './entities/box.entity';

/**
 * Pure mapping from a stored box and the engine's answer to the API
 * response. Notice kinds pass through: the engine's and the contract's are
 * the same words.
 */

/** What every box answer shows about the box itself. */
const boxFields = (box: Box): Omit<BoxSummary, 'fromPrice'> => ({
  id: box.id,
  urlName: box.urlName,
  name: box.name,
  title: box.title,
  description: box.description,
  imagePath: box.imagePath,
  fixedParticipants: box.fixedParticipants,
});

export const toBoxSummary = (
  box: Box,
  fromPrice: number | null,
): BoxSummary => ({ ...boxFields(box), fromPrice });

function toItem(item: PackedItem, products: Map<number, Product>): BoxItem {
  const product = products.get(item.product.id);
  const variant = product?.variants.find((v) => v.id === item.variant.id);
  if (!product || !variant) {
    throw new Error(
      `Packed item ${item.product.id}/${item.variant.id} was not loaded`,
    );
  }
  return toBoxItem(product, variant, item.packages);
}

export function toBoxDetail(
  box: Box,
  participants: number,
  packed: PackedBox,
  products: Map<number, Product>,
  price: BoxPricing,
): BoxDetail {
  const lines: BoxLine[] = packed.lines.map((line) => ({
    group: line.group,
    items: line.items.map((item) => toItem(item, products)),
    kept: line.kept,
    lineTotal: line.lineTotal,
    notices: line.notices,
    options: line.options.map((option) => ({
      productName: option.product.name,
      items: option.items.map((item) => toItem(item, products)),
      total: option.total,
    })),
  }));
  return {
    ...boxFields(box),
    participants,
    lines,
    notices: packed.notices,
    regularTotal: packed.regularTotal,
    price,
  };
}
