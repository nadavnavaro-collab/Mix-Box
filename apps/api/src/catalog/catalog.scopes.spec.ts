import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { CATALOG_ENTITIES } from './entities';
import { Product } from './entities/product.entity';
import {
  applyFilters,
  applySearch,
  fromPriceSql,
  inStock,
  likePattern,
  productIdsPage,
  similarOrder,
  sortOrder,
  sizeInStock,
  visibleTo,
  withMainImages,
  withSizeImages,
  withSizesForSale,
} from './catalog.scopes';

function recorder() {
  const calls: unknown[][] = [];
  const query = {
    andWhere: (...args: unknown[]) => {
      calls.push(args);
      return query;
    },
  };
  return { query: query as unknown as SelectQueryBuilder<object>, calls };
}

/**
 * A real Postgres query builder with the catalog entities, never connected:
 * TypeORM writes the SQL from the entity metadata, so a misspelled column or
 * entity shows up in the generated text.
 */
const sql = new DataSource({ type: 'postgres', entities: CATALOG_ENTITIES });
beforeAll(async () => {
  // Metadata is normally built on `initialize()`, which would connect
  await (
    sql as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
});
const products = () => sql.createQueryBuilder(Product, 'product');
/** Products with the subcategory and category a product list joins. */
const categorised = () =>
  products()
    .innerJoin('product.subcategory', 'subcategory')
    .innerJoin('subcategory.category', 'category');

describe('catalog scopes', () => {
  it('applies the age rule on a category query with the viewer', () => {
    const { query, calls } = recorder();
    visibleTo(query, { category: 'c' }, { age: 'unknown' });
    expect(calls).toEqual([
      ['((c.isAlcoholic = false) OR :adult)', { adult: false }],
    ]);
  });

  it('on a product query, also hides adult-themed products (the drinking card game) without 18+', () => {
    const { query, calls } = recorder();
    visibleTo(query, { category: 'c', product: 'p' }, { age: 'adult' });
    expect(calls).toEqual([
      [
        '((c.isAlcoholic = false AND p.isAdultThemed = false) OR :adult)',
        { adult: true },
      ],
    ]);
  });

  it('writes the in-stock rule once, for any size alias', () => {
    expect(sizeInStock('v')).toBe('v.isForSale = true AND v.inStock > 0');
  });

  it('loads a card’s sizes for sale, inner or left, and the first images', () => {
    const inner = withMainImages(
      withSizesForSale(products(), 'inner'),
    ).getQuery();
    expect(inner).toContain(
      'INNER JOIN "product_variant" "variant" ON "variant"."productId"="product"."id" AND ("variant"."isForSale" = true)',
    );
    expect(inner).toContain('"image"."imageOrder" = 0');
    expect(inner).toContain('"variantImage"."imageOrder" = 0');
    expect(withSizesForSale(products(), 'left').getQuery()).toContain(
      'LEFT JOIN "product_variant" "variant"',
    );
  });

  it('applies the same rules under another alias (the quote’s `size`)', () => {
    const query = withSizeImages(
      withSizesForSale(products(), 'left', 'size'),
      'size',
    ).getQuery();
    expect(query).toContain(
      'LEFT JOIN "product_variant" "size" ON "size"."productId"="product"."id" AND ("size"."isForSale" = true)',
    );
    expect(query).toContain('"sizeImage"."imageOrder" = 0');
  });

  it('applies only the filters that have a value', () => {
    const { query, calls } = recorder();
    applyFilters(query, { subcategory: 'sweets' });
    expect(calls).toEqual([
      ['subcategory.urlName = :subcategory', { subcategory: 'sweets' }],
    ]);
  });

  it('applies nothing without filters', () => {
    const { query, calls } = recorder();
    applyFilters(query, {});
    expect(calls).toEqual([]);
  });

  it('keeps a product only when a size for sale is in stock, on the given alias', () => {
    const query = inStock(products().select('product.id'), 'product');
    expect(query.getQuery()).toBe(
      'SELECT "product"."id" AS "product_id" FROM "product" "product" WHERE EXISTS (SELECT 1 FROM "product_variant" "stocked" WHERE "stocked"."productId" = "product"."id" AND "stocked"."isForSale" = true AND "stocked"."inStock" > 0)',
    );
  });

  it('ranks the same subcategory first, then by id', () => {
    const query = productIdsPage(
      categorised(),
      similarOrder({ subcategoryId: 2 }),
    );
    const [text, parameters] = query.getQueryAndParameters();
    expect(text).toContain(
      'ORDER BY CASE WHEN "product"."subcategoryId" = $1 THEN 0 ELSE 1 END ASC, "product"."id" ASC',
    );
    expect(parameters).toEqual([2]);
  });

  it('searches the product, subcategory and category names, ignoring case', () => {
    const query = applySearch(
      products()
        .innerJoin('product.subcategory', 'subcategory')
        .innerJoin('subcategory.category', 'category')
        .select('product.id'),
      'קולה',
    );
    expect(query.getQuery()).toContain(
      '("product"."name" ILIKE :search OR "subcategory"."name" ILIKE :search OR "category"."name" ILIKE :search)',
    );
    expect(query.getParameters()).toMatchObject({ search: '%קולה%' });
  });

  it('makes LIKE wildcards in a search match themselves', () => {
    expect(likePattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });

  it('leaves the query alone without a search', () => {
    const { query, calls } = recorder();
    applySearch(query, undefined);
    expect(calls).toEqual([]);
  });

  it('writes "החל מ־" in SQL as the cheapest size in stock, else the cheapest size', () => {
    expect(fromPriceSql('v')).toBe(
      'COALESCE(MIN(v.price) FILTER (WHERE v.isForSale = true AND v.inStock > 0), MIN(v.price))',
    );
  });

  it('pages product ids grouped by every column an order may use', () => {
    expect(
      productIdsPage(categorised(), sortOrder(undefined)).getQuery(),
    ).toContain(
      'GROUP BY "product"."id", "subcategory"."id", "category"."id" ORDER BY "category"."id" ASC, "subcategory"."id" ASC, "product"."id" ASC',
    );
  });

  it('sorts by that price on a grouped list, then by id, so paging is stable', () => {
    const query = productIdsPage(
      withSizesForSale(categorised(), 'inner'),
      sortOrder('priceDesc'),
    );
    expect(query.getQuery()).toContain(
      'ORDER BY COALESCE(MIN("variant"."price") FILTER (WHERE "variant"."isForSale" = true AND "variant"."inStock" > 0), MIN("variant"."price")) DESC, "product"."id" ASC',
    );
  });

  it('sorts by name', () => {
    expect(
      productIdsPage(categorised(), sortOrder('name')).getQuery(),
    ).toContain('ORDER BY "product"."name" ASC, "product"."id" ASC');
  });
});
