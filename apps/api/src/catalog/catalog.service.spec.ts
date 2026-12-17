import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity';
import { Product } from './entities/product.entity';
import { product } from './catalog.fixtures';
import { CatalogService } from './catalog.service';

const guest = { age: 'unknown' } as const;
const adult = { age: 'adult' } as const;
/** The age rule on a product query: no alcohol and no adult-themed product without 18+. */
const AGE_RULE =
  '((category.isAlcoholic = false AND product.isAdultThemed = false) OR :adult)';
/** On the category list, which has no product. */
const CATEGORY_AGE_RULE = '((category.isAlcoholic = false) OR :adult)';

/**
 * A query builder stub that records every call. `getMany`/`getOne` answer with
 * `rows`; `getRawMany` answers with `raw` (the ranked ids), so a test can give
 * the two steps different orders.
 */
function fakeQuery<T>(rows: T[], raw: object[] = []) {
  const calls: [string, ...unknown[]][] = [];
  const query: Record<string, unknown> = {};
  for (const method of [
    'innerJoinAndSelect',
    'leftJoinAndSelect',
    'where',
    'andWhere',
    'orderBy',
    'addOrderBy',
    'select',
    'addSelect',
    'groupBy',
    'addGroupBy',
    'offset',
    'limit',
    'setParameter',
    'subQuery',
    'from',
  ]) {
    query[method] = (...args: unknown[]) => {
      calls.push([method, ...args]);
      return query;
    };
  }
  query['getMany'] = async () => rows;
  query['getOne'] = async () => rows[0] ?? null;
  query['getRawMany'] = async () => raw;
  query['getRawOne'] = async () => ({ count: String(rows.length) });
  query['getQuery'] = () => '(subquery)';
  return { query, calls };
}

function setup(
  rows: Product[] = [product()],
  raw: object[] = rows.map((row) => ({ id: row.id })),
) {
  const products = fakeQuery(rows, raw);
  const categories = fakeQuery<Category>([]);
  const service = new CatalogService(
    {
      createQueryBuilder: () => categories.query,
    } as unknown as Repository<Category>,
    {
      createQueryBuilder: () => products.query,
    } as unknown as Repository<Product>,
  );
  const conditions = () =>
    products.calls
      .filter(([m]) => m === 'where' || m === 'andWhere')
      .map(([, sql]) => sql);
  return { service, calls: products.calls, conditions, categories };
}

describe('CatalogService', () => {
  it('lists categories through the same age rule, in id order', async () => {
    const { service, categories } = setup();
    await service.listCategories(guest);
    expect(categories.calls).toContainEqual([
      'andWhere',
      CATEGORY_AGE_RULE,
      { adult: false },
    ]);
    expect(categories.calls).toContainEqual(['orderBy', 'category.id', 'ASC']);
  });

  it('hides alcoholic categories from a guest and shows them to an adult', async () => {
    const { service, calls } = setup();
    await service.listCategories(adult);
    await service.listProducts(adult);
    expect(calls).toContainEqual(['andWhere', AGE_RULE, { adult: true }]);
  });

  it('never lists products from an alcoholic category to a guest', async () => {
    const { service, calls } = setup();
    const list = await service.listProducts(guest);
    expect(calls).toContainEqual(['andWhere', AGE_RULE, { adult: false }]);
    expect(list.data).toHaveLength(1);
    expect(list.data[0]).toMatchObject({ urlName: 'cola', fromPrice: 1000 });
  });

  it('only joins sizes that are for sale', async () => {
    const { service, calls } = setup();
    await service.listProducts(guest);
    expect(calls).toContainEqual([
      'innerJoinAndSelect',
      'product.variants',
      'variant',
      'variant.isForSale = true',
    ]);
  });

  it('loads only the first images for the list', async () => {
    const { service, calls } = setup();
    await service.listProducts(guest);
    expect(calls).toContainEqual([
      'leftJoinAndSelect',
      'product.images',
      'image',
      'image.imageOrder = 0',
    ]);
    expect(calls).toContainEqual([
      'leftJoinAndSelect',
      'variant.images',
      'variantImage',
      'variantImage.imageOrder = 0',
    ]);
  });

  it('applies the filters and answers with a page envelope', async () => {
    const { service, calls } = setup();
    const list = await service.listProducts(guest, {
      filters: { category: 'snacks', subcategory: 'sweets' },
      pagination: { page: 2, limit: 10 },
    });
    expect(calls).toContainEqual([
      'andWhere',
      'category.urlName = :category',
      { category: 'snacks' },
    ]);
    expect(calls).toContainEqual([
      'andWhere',
      'subcategory.urlName = :subcategory',
      { subcategory: 'sweets' },
    ]);
    expect(calls).toContainEqual(['offset', 10]);
    expect(calls).toContainEqual(['limit', 10]);
    expect(list.meta).toEqual({ page: 2, limit: 10, total: 1 });
  });

  it('defaults to the first page of 24', async () => {
    const { service, calls } = setup();
    const list = await service.listProducts(guest);
    expect(calls).toContainEqual(['offset', 0]);
    expect(list.meta).toMatchObject({ page: 1, limit: 24 });
  });

  it('returns one product with every image and the age rule applied', async () => {
    const { service, conditions, calls } = setup();
    const detail = await service.getProduct(guest, 'cola');
    expect(conditions()).toEqual([AGE_RULE, 'product.urlName = :urlName']);
    expect(calls).toContainEqual([
      'leftJoinAndSelect',
      'product.images',
      'image',
    ]);
    expect(detail.description).toBe('קרה ומוגזת.');
  });

  it('pages in two steps: the ids in SQL with the total, then those cards in that order', async () => {
    const cola = product();
    const tonic = product({ id: 8, urlName: 'tonic-water' });
    const { service, calls } = setup([cola, tonic], [{ id: 8 }, { id: 7 }]);
    const list = await service.listProducts(guest);
    expect(calls).toContainEqual(['select', 'product.id', 'id']);
    expect(calls).toContainEqual(['groupBy', 'product.id']);
    expect(calls).toContainEqual([
      'select',
      'COUNT(DISTINCT product.id)',
      'count',
    ]);
    expect(list.data.map((p) => p.urlName)).toEqual(['tonic-water', 'cola']);
    expect(list.meta.total).toBe(2);
  });

  it('searches, filters to what is in stock and sorts by price, in SQL', async () => {
    const { service, calls, conditions } = setup();
    await service.listProducts(guest, {
      search: '50%',
      filters: { inStock: true },
      sort: 'priceAsc',
    });
    expect(conditions()).toContain('EXISTS (subquery)');
    expect(calls).toContainEqual([
      'andWhere',
      expect.anything(),
      { search: '%50\\%%' },
    ]);
    expect(calls).toContainEqual([
      'addOrderBy',
      'COALESCE(MIN(variant.price) FILTER (WHERE variant.isForSale = true AND variant.inStock > 0), MIN(variant.price))',
      'ASC',
    ]);
    expect(calls).toContainEqual(['addOrderBy', 'product.id', 'ASC']);
  });

  it('keeps the catalog order without a sort, and ignores inStock=false', async () => {
    const { service, calls, conditions } = setup();
    await service.listProducts(guest, { filters: { inStock: false } });
    expect(conditions()).not.toContain('EXISTS (subquery)');
    expect(calls).toContainEqual(['addOrderBy', 'category.id', 'ASC']);
    expect(calls).toContainEqual(['addOrderBy', 'subcategory.id', 'ASC']);
  });

  it('gives each category the number of products the viewer can see', async () => {
    const drinks = Object.assign(new Category(), {
      id: 1,
      urlName: 'soft-drinks',
      name: 'שתייה',
      subcategories: [],
    });
    const snacks = Object.assign(new Category(), {
      id: 3,
      urlName: 'snacks',
      name: 'נשנושים',
      subcategories: [],
    });
    const { service, categories } = setup(
      [product()],
      [{ id: 1, count: '12' }],
    );
    (categories.query as { getMany: () => Promise<Category[]> }).getMany =
      async () => [drinks, snacks];
    const list = await service.listCategories(guest);
    expect(list.map((c) => [c.urlName, c.productCount])).toEqual([
      ['soft-drinks', 12],
      ['snacks', 0],
    ]);
  });

  describe('listSimilar', () => {
    const cola = product({ subcategoryId: 2 });
    const tonic = product({ id: 8, urlName: 'tonic-water' });
    const soda = product({ id: 9, urlName: 'soda' });

    it('asks the database for 4 in-stock products of the category, ranked, without the product', async () => {
      const { service, calls, conditions } = setup([cola]);
      await service.listSimilar(guest, 'cola');
      expect(calls).toContainEqual([
        'andWhere',
        'category.id = :categoryId',
        { categoryId: 1 },
      ]);
      expect(calls).toContainEqual([
        'andWhere',
        'product.id != :productId',
        { productId: 7 },
      ]);
      expect(calls).toContainEqual(['andWhere', AGE_RULE, { adult: false }]);
      // In stock on the `product` alias (the SQL itself is in catalog.scopes.spec.ts)
      expect(calls).toContainEqual(['where', 'stocked.productId = product.id']);
      expect(calls).toContainEqual([
        'andWhere',
        'stocked.isForSale = true AND stocked.inStock > 0',
      ]);
      expect(conditions()).toContain('EXISTS (subquery)');
      expect(calls).toContainEqual(['groupBy', 'product.id']);
      expect(calls).toContainEqual(['setParameter', 'similarSubcategoryId', 2]);
      expect(calls).toContainEqual(['limit', 4]);
    });

    it('returns the cards in the ranked order, not the order they load in', async () => {
      const { service } = setup([cola, tonic, soda], [{ id: 9 }, { id: 8 }]);
      const similar = await service.listSimilar(guest, 'cola');
      expect(similar.map((p) => p.urlName)).toEqual(['soda', 'tonic-water']);
    });

    it('loads no cards when nothing is similar', async () => {
      const { service, calls } = setup([cola], []);
      expect(await service.listSimilar(guest, 'cola')).toEqual([]);
      expect(
        calls.some(([, sql]) => String(sql).includes('IN (:...ids)')),
      ).toBe(false);
    });

    it('throws 404 for a hidden or unknown product', async () => {
      const { service } = setup([]);
      await expect(service.listSimilar(guest, 'vodka')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  it('throws 404 for an unknown or hidden product', async () => {
    const { service } = setup([]);
    await expect(service.getProduct(guest, 'vodka')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
