import { isAdult, type Viewer } from '../age/viewer';
import {
  sizeInStock,
  visibleTo,
  withMainImages,
  withSizesForSale,
} from '../catalog/catalog.scopes';
import { Product } from '../catalog/entities/product.entity';
import type { EntityManager, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import {
  type EngineProduct,
  type EngineRule,
  type PackedBox,
  packBox,
} from './box-engine';
import { BoxRule } from './entities/box-rule.entity';
import { Box } from './entities/box.entity';

/**
 * How many candidates per subcategory the database hands the engine: enough
 * to make up any line and offer a few other ways, without loading the
 * catalog. Per subcategory, where the unit and the engine's first
 * substitution step match, so cheap beers never crowd out a vodka's rum.
 */
export const CANDIDATES_PER_SUBCATEGORY = 8;

/** An active box with its recipe, or null. */
export function findActiveBox(
  manager: EntityManager,
  urlName: string,
): Promise<Box | null> {
  return manager.findOne(Box, {
    where: { urlName, isActive: true },
    relations: { rules: true },
    order: { rules: { id: 'ASC' } },
  });
}

/**
 * Products as a card loads them (the catalog's own scopes), with their
 * category. `left` for the recipe's products, loaded even with no size for
 * sale (the engine reports them missing); `inner` for candidates.
 */
const productCards = (manager: EntityManager, sizes: 'inner' | 'left') =>
  withMainImages(
    withSizesForSale(
      manager
        .createQueryBuilder(Product, 'product')
        .innerJoinAndSelect('product.subcategory', 'subcategory')
        .innerJoinAndSelect('subcategory.category', 'category'),
      sizes,
    ),
  );

export interface CandidateScope {
  /** The categories of the recipe's products. */
  categoryIds: number[];
  /** Already loaded, so they don't take a candidate's place. */
  recipeIds: number[];
}

/**
 * The ranking behind `candidateIds`, as raw rows `{ id }`: products of the
 * given categories the viewer may see, with a size in stock, ranked inside
 * each subcategory by the selection policy (lowest price per unit, then id)
 * and cut to `CANDIDATES_PER_SUBCATEGORY` in SQL.
 */
export function candidateRanking(
  manager: EntityManager,
  { categoryIds, recipeIds }: CandidateScope,
  viewer: Viewer,
): SelectQueryBuilder<ObjectLiteral> {
  const ranked = manager
    .createQueryBuilder(Product, 'product')
    .innerJoin('product.subcategory', 'subcategory')
    .innerJoin('subcategory.category', 'category')
    .innerJoin('product.variants', 'variant', sizeInStock('variant'))
    .select('product.id', 'id')
    .addSelect(
      'ROW_NUMBER() OVER (PARTITION BY subcategory.id ORDER BY MIN(variant.price / (variant.itemsPerPack * variant.contentPerItem)), product.id)',
      'rank',
    )
    .where('category.id IN (:...categoryIds)', { categoryIds })
    .andWhere('product.id NOT IN (:...recipeIds)', { recipeIds })
    .groupBy('product.id')
    .addGroupBy('subcategory.id');
  visibleTo(ranked, { category: 'category', product: 'product' }, viewer);

  return manager
    .createQueryBuilder()
    .select('ranked.id', 'id')
    .from(`(${ranked.getQuery()})`, 'ranked')
    .where('ranked.rank <= :perSubcategory', {
      perSubcategory: CANDIDATES_PER_SUBCATEGORY,
    })
    .setParameters(ranked.getParameters());
}

/** The ids of the candidates `candidateRanking` keeps. */
export async function candidateIds(
  manager: EntityManager,
  scope: CandidateScope,
  viewer: Viewer,
): Promise<number[]> {
  const rows = await candidateRanking(manager, scope, viewer).getRawMany<{
    id: number;
  }>();
  return rows.map((row) => Number(row.id));
}

export const toEngineProduct = (product: Product): EngineProduct => ({
  id: product.id,
  name: product.name,
  subcategoryId: product.subcategoryId,
  categoryId: product.subcategory.categoryId,
  group: product.subcategory.category.boxGroup,
  isAlcoholic: product.subcategory.category.isAlcoholic,
  isAdultThemed: product.isAdultThemed,
  contentUnit: product.contentUnit,
  variants: product.variants.map(
    ({ id, itemsPerPack, contentPerItem, price, inStock }) => ({
      id,
      itemsPerPack,
      contentPerItem,
      price,
      inStock,
    }),
  ),
});

export const toEngineRule = (rule: BoxRule): EngineRule => ({
  productId: rule.productId,
  quantityType: rule.quantityType,
  amount: rule.amount,
  groupSize: rule.groupSize,
  maxPerPerson: rule.maxPerPerson,
  alternativeProductId: rule.alternativeProductId,
  isFlexible: rule.isFlexible,
});

export interface PackedStoredBox {
  packed: PackedBox;
  /** Every product the engine was given, for mapping its answer. */
  products: Map<number, Product>;
}

/**
 * Packs a stored box: the recipe's products and alternatives (alcohol
 * included: the engine applies the age rule to them) and the candidates the
 * database picked, then the engine.
 */
export async function packStoredBox(
  manager: EntityManager,
  box: Box,
  participants: number,
  viewer: Viewer,
): Promise<PackedStoredBox> {
  const recipeIds = box.rules.flatMap((rule) =>
    rule.alternativeProductId === null
      ? [rule.productId]
      : [rule.productId, rule.alternativeProductId],
  );
  const recipe = await productCards(manager, 'left')
    .where('product.id IN (:...recipeIds)', { recipeIds })
    .getMany();
  const categoryIds = [
    ...new Set(recipe.map((product) => product.subcategory.categoryId)),
  ];
  const ids = await candidateIds(manager, { categoryIds, recipeIds }, viewer);
  const candidates =
    ids.length > 0
      ? await productCards(manager, 'inner')
          .where('product.id IN (:...ids)', { ids })
          .getMany()
      : [];

  const products = new Map(
    [...recipe, ...candidates].map((product) => [product.id, product]),
  );
  const packed = packBox({
    rules: box.rules.map(toEngineRule),
    participants,
    adult: isAdult(viewer),
    catalog: [...products.values()].map(toEngineProduct),
  });
  return { packed, products };
}
