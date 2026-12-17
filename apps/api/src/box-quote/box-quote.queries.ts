import { BoxGroup } from '@mixbox/contracts';
import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import type { Viewer } from '../age/viewer';
import {
  inStock,
  visibleTo,
  withMainImages,
  withSizeImages,
  withSizesForSale,
} from '../catalog/catalog.scopes';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { BoxRule } from '../boxes/entities/box-rule.entity';
import { Box } from '../boxes/entities/box.entity';

/**
 * The asked sizes the viewer may see (the age rule: alcohol and
 * adult-themed products), on sale or not, loaded as a product card loads
 * them (the catalog's scopes), each product with all its sizes for sale,
 * which the editor offers. One query. The cart reads sizes taken off sale
 * too, to flag them on a line it keeps.
 */
export function visibleVariantsQuery(
  manager: EntityManager,
  variantIds: number[],
  viewer: Viewer,
): SelectQueryBuilder<ProductVariant> {
  // The root is the asked size (`variant`); its product's other sizes are `size`
  const asked = withMainImages(
    manager
      .createQueryBuilder(ProductVariant, 'variant')
      .innerJoinAndSelect('variant.product', 'product')
      .innerJoinAndSelect('product.subcategory', 'subcategory')
      .innerJoinAndSelect('subcategory.category', 'category'),
  );
  const query = withSizeImages(
    withSizesForSale(asked, 'left', 'size'),
    'size',
  ).where('variant.id IN (:...variantIds)', { variantIds });
  return visibleTo(query, { category: 'category', product: 'product' }, viewer);
}

/** `visibleVariantsQuery`, for sale only: what the editor's quote may price. */
export function quoteVariantsQuery(
  manager: EntityManager,
  variantIds: number[],
  viewer: Viewer,
): SelectQueryBuilder<ProductVariant> {
  return visibleVariantsQuery(manager, variantIds, viewer).andWhere(
    'variant.isForSale = true',
  );
}

/** The recipe rules whose product is an essential, as `rule` with `product`. */
function essentialRules(manager: EntityManager) {
  return manager
    .createQueryBuilder(BoxRule, 'rule')
    .innerJoin('rule.product', 'product')
    .innerJoin('product.subcategory', 'subcategory')
    .innerJoin('subcategory.category', 'category')
    .where('category.boxGroup = :group', { group: BoxGroup.ESSENTIALS });
}

/**
 * `essentialsUnavailable` for a ready-made box (the name the spec and
 * `isFullBox` use): its recipe calls for essentials and none of them passes
 * the catalog's `inStock`. The engine makes essentials up only by themselves,
 * so this is exactly when its packed box notes them all out of stock. Null
 * for an unknown or inactive box.
 */
export async function essentialsUnavailable(
  manager: EntityManager,
  urlName: string,
): Promise<boolean | null> {
  const box = await manager.findOne(Box, {
    where: { urlName, isActive: true },
    select: { id: true },
  });
  if (!box) return null;
  const essentials = essentialRules(manager).andWhere('rule.boxId = :boxId', {
    boxId: box.id,
  });
  const hasEssentials = await essentials.clone().getExists();
  const anyInStock = await inStock(essentials, 'product').getExists();
  return hasEssentials && !anyInStock;
}

/**
 * The same rule for the boxes in a cart, by id and without the `isActive`
 * filter: a box deactivated after it was added must still price. Two
 * queries for any number of boxes; an unknown id answers false.
 */
export async function essentialsUnavailableByBox(
  manager: EntityManager,
  boxIds: number[],
): Promise<Map<number, boolean>> {
  if (boxIds.length === 0) return new Map();
  const ofBoxes = () =>
    essentialRules(manager)
      .select('rule.boxId', 'boxId')
      .andWhere('rule.boxId IN (:...boxIds)', { boxIds })
      .groupBy('rule.boxId');
  const [withEssentials, withOneInStock] = await Promise.all([
    ofBoxes().getRawMany<{ boxId: number }>(),
    inStock(ofBoxes(), 'product').getRawMany<{ boxId: number }>(),
  ]);
  const stocked = new Set(withOneInStock.map((row) => row.boxId));
  const soldOut = new Set(
    withEssentials.map((row) => row.boxId).filter((id) => !stocked.has(id)),
  );
  return new Map(boxIds.map((id) => [id, soldOut.has(id)]));
}
