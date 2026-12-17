import type { ProductFilters, ProductSort } from '@mixbox/contracts';
import { Brackets, type ObjectLiteral, type SelectQueryBuilder } from 'typeorm';
import { isAdult, type Viewer } from '../age/viewer';
import { ProductVariant } from './entities/product-variant.entity';
import type { Product } from './entities/product.entity';

/**
 * Query rules shared by every catalog read. Each rule lives here once, so the
 * list, its count, the product page and any later endpoint apply exactly the
 * same conditions.
 */

/** The aliases the age rule reads: the category, and the product when the query has one. */
export interface AgeRuleAliases {
  category: string;
  product?: string;
}

/**
 * The age rule, for a viewer who hasn't declared 18+: no alcoholic category
 * and, on a product query, no adult-themed product (the drinking card game).
 * The shop and the boxes both read it, so they never disagree.
 */
export function visibleTo<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  { category, product }: AgeRuleAliases,
  viewer: Viewer,
): SelectQueryBuilder<T> {
  const allowed = product
    ? `${category}.isAlcoholic = false AND ${product}.isAdultThemed = false`
    : `${category}.isAlcoholic = false`;
  return query.andWhere(`((${allowed}) OR :adult)`, {
    adult: isAdult(viewer),
  });
}

/**
 * A size that can be sold now: the SQL side of `isSoldOut` in
 * @mixbox/contracts — change the two together. Every query that needs a
 * stocked size uses this, in a join condition or inside `inStock`.
 */
export const sizeInStock = (variantAlias: string) =>
  `${variantAlias}.isForSale = true AND ${variantAlias}.inStock > 0`;

/** A size that is on sale, shown or not in stock. */
const sizeForSale = (sizeAlias: string) => `${sizeAlias}.isForSale = true`;

/** The image a card shows: the first one. */
const firstImage = (imageAlias: string) => `${imageAlias}.imageOrder = 0`;

/**
 * What a product card loads, part 1: the product's sizes for sale (only
 * those), joined as `sizeAlias`. `inner` keeps only products that have one;
 * `left` keeps the rest too (a box recipe's own product, which the engine
 * then reports missing).
 */
export function withSizesForSale<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  join: 'inner' | 'left',
  sizeAlias = 'variant',
): SelectQueryBuilder<T> {
  const condition = sizeForSale(sizeAlias);
  return join === 'inner'
    ? query.innerJoinAndSelect('product.variants', sizeAlias, condition)
    : query.leftJoinAndSelect('product.variants', sizeAlias, condition);
}

/** The first image of each size joined as `sizeAlias`, as `<sizeAlias>Image`. */
export function withSizeImages<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  sizeAlias: string,
): SelectQueryBuilder<T> {
  const imageAlias = `${sizeAlias}Image`;
  return query.leftJoinAndSelect(
    `${sizeAlias}.images`,
    imageAlias,
    firstImage(imageAlias),
  );
}

/** What a product card loads, part 2: the first image of the product and of each size. */
export function withMainImages<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  sizeAlias = 'variant',
): SelectQueryBuilder<T> {
  return withSizeImages(
    query.leftJoinAndSelect('product.images', 'image', firstImage('image')),
    sizeAlias,
  );
}

type FilterRule<K extends keyof ProductFilters> = (
  query: SelectQueryBuilder<ObjectLiteral>,
  value: NonNullable<ProductFilters[K]>,
) => void;

/** One entry per filter; `ProductFilters` makes a missing entry a compile error. */
const FILTER_RULES: { [K in keyof Required<ProductFilters>]: FilterRule<K> } = {
  category: (query, category) =>
    query.andWhere('category.urlName = :category', { category }),
  subcategory: (query, subcategory) =>
    query.andWhere('subcategory.urlName = :subcategory', { subcategory }),
  // `false` means "everything", the same as leaving the filter out
  inStock: (query, wanted) => {
    if (wanted) inStock(query, 'product');
  },
};

/** Applies every filter that has a value. Expects the `category` and `subcategory` aliases. */
export function applyFilters<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  filters: ProductFilters,
): SelectQueryBuilder<T> {
  for (const key of Object.keys(FILTER_RULES) as (keyof ProductFilters)[]) {
    applyRule(query as SelectQueryBuilder<ObjectLiteral>, key, filters);
  }
  return query;
}

/** One filter's rule, typed per key, so each rule gets its own value type. */
function applyRule<K extends keyof ProductFilters>(
  query: SelectQueryBuilder<ObjectLiteral>,
  key: K,
  filters: ProductFilters,
) {
  const value = filters[key];
  if (value !== undefined) {
    FILTER_RULES[key](query, value as NonNullable<ProductFilters[K]>);
  }
}

/** Products with a size in stock (`sizeInStock`), on the given product alias. */
export function inStock<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  productAlias: string,
): SelectQueryBuilder<T> {
  const stocked = query
    .subQuery()
    .select('1')
    .from(ProductVariant, 'stocked')
    .where(`stocked.productId = ${productAlias}.id`)
    .andWhere(sizeInStock('stocked'))
    .getQuery();
  return query.andWhere(`EXISTS ${stocked}`);
}

/** LIKE's wildcards and its escape, so a search for "%" or "_" finds those characters. */
export const likePattern = (text: string) =>
  `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

/**
 * The search: the text anywhere in the product's, its subcategory's or its
 * category's name, ignoring case. Expects the `subcategory` and `category`
 * aliases; no search leaves the query as it is.
 */
export function applySearch<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  search: string | undefined,
): SelectQueryBuilder<T> {
  if (!search) return query;
  return query.andWhere(
    new Brackets((names) =>
      names
        .where('product.name ILIKE :search')
        .orWhere('subcategory.name ILIKE :search')
        .orWhere('category.name ILIKE :search'),
    ),
    { search: likePattern(search) },
  );
}

/**
 * "החל מ־" in SQL: the cheapest size in stock, else the cheapest size — the
 * SQL side of `fromPrice` in catalog.mapper.ts; change the two together. On
 * a query grouped by product, with its sizes for sale joined as `variant`.
 */
export const fromPriceSql = (variantAlias = 'variant') =>
  `COALESCE(MIN(${variantAlias}.price) FILTER (WHERE ${sizeInStock(variantAlias)}), MIN(${variantAlias}.price))`;

/**
 * How a page of product ids is ordered. `productIdsPage` groups the query and
 * ends every order on `product.id`, so an order only says what comes first.
 */
export type ProductOrder = (query: SelectQueryBuilder<ObjectLiteral>) => void;

/** One order per `ProductSort`; the Record makes a new sort a compile error. */
const SORT_RULES: Record<ProductSort, ProductOrder> = {
  priceAsc: (query) => query.addOrderBy(fromPriceSql(), 'ASC'),
  priceDesc: (query) => query.addOrderBy(fromPriceSql(), 'DESC'),
  name: (query) => query.addOrderBy('product.name', 'ASC'),
};

/** Without a sort the list follows the catalog: category, then subcategory. */
const CATALOG_ORDER: ProductOrder = (query) =>
  query.addOrderBy('category.id', 'ASC').addOrderBy('subcategory.id', 'ASC');

/** The product list's order for a `sort`, or the catalog's without one. */
export const sortOrder = (sort: ProductSort | undefined): ProductOrder =>
  sort ? SORT_RULES[sort] : CATALOG_ORDER;

/**
 * A page of product ids in `order`. One row per product, so LIMIT counts
 * products and not their sizes, grouped also by the subcategory and category
 * so any order may use their columns; every order ends on `product.id`, so
 * equal prices or names keep one order and paging never repeats or skips.
 */
export function productIdsPage<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  order: ProductOrder,
): SelectQueryBuilder<T> {
  const ids = query
    .select('product.id', 'id')
    .groupBy('product.id')
    .addGroupBy('subcategory.id')
    .addGroupBy('category.id');
  order(ids as SelectQueryBuilder<ObjectLiteral>);
  return ids.addOrderBy('product.id', 'ASC');
}

/** What a similarity rule compares candidates with. */
type SimilarTo = Pick<Product, 'subcategoryId'>;

type SimilarityRule = (
  query: SelectQueryBuilder<ObjectLiteral>,
  base: SimilarTo,
) => void;

/**
 * How similar products are ranked, most important first: reorder, remove or
 * add a line. `productIdsPage` groups the query and adds the stable order by
 * id, so a rule may order by any product, subcategory or category column.
 */
const SIMILARITY_RULES: SimilarityRule[] = [
  // The same subcategory before the rest of the category
  (query, base) =>
    query
      .addOrderBy(
        'CASE WHEN product.subcategoryId = :similarSubcategoryId THEN 0 ELSE 1 END',
      )
      .setParameter('similarSubcategoryId', base.subcategoryId),
];

/** The similar-products order for `base`, by `SIMILARITY_RULES`. */
export const similarOrder =
  (base: SimilarTo): ProductOrder =>
  (query) => {
    for (const rule of SIMILARITY_RULES) rule(query, base);
  };
