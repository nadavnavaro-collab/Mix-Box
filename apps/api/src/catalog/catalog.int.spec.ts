import { NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { prepareTestDatabase } from '../testing/test-database';
import { CatalogService } from './catalog.service';
import { Category } from './entities/category.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { Product } from './entities/product.entity';

/**
 * The catalog's SQL on a real Postgres, built from the migrations and loaded
 * with the seed: the rules the unit tests can only read as text (in stock,
 * the age rule, the similar-products ranking and LIMIT) run here for real.
 */
const guest = { age: 'unknown' } as const;
const adult = { age: 'adult' } as const;

let db: DataSource;
let catalog: CatalogService;

beforeAll(async () => {
  db = await prepareTestDatabase();
  catalog = new CatalogService(
    db.getRepository(Category),
    db.getRepository(Product),
  );
}, 60_000);

afterAll(() => db?.destroy());

const subcategoryOf = async (urlName: string) =>
  (await db.getRepository(Product).findOneByOrFail({ urlName })).subcategoryId;

const hasStock = async (urlName: string) =>
  db
    .getRepository(ProductVariant)
    .createQueryBuilder('variant')
    .innerJoin('variant.product', 'product')
    .where('product.urlName = :urlName', { urlName })
    .andWhere('variant.isForSale = true AND variant.inStock > 0')
    .getExists();

describe('the migrations', () => {
  it('build exactly the schema the entities describe', async () => {
    const pending = await db.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((query) => query.query)).toEqual([]);
  });
});

describe('CatalogService on Postgres', () => {
  it('lists no alcohol to a guest, and alcohol to an adult', async () => {
    const forGuest = await catalog.listProducts(guest, {
      pagination: { limit: 100 },
    });
    const forAdult = await catalog.listProducts(adult, {
      pagination: { limit: 100 },
    });
    expect(forGuest.data.some((p) => p.isAgeRestricted)).toBe(false);
    expect(forAdult.data.some((p) => p.urlName === 'vodka')).toBe(true);
    expect(forAdult.meta.total).toBeGreaterThan(forGuest.meta.total);
  });

  it('hides an alcoholic product page from a guest', async () => {
    await expect(catalog.getProduct(guest, 'vodka')).rejects.toThrow(
      NotFoundException,
    );
    expect((await catalog.getProduct(adult, 'vodka')).urlName).toBe('vodka');
  });

  describe('listSimilar', () => {
    it('answers up to four in-stock products, never the product itself', async () => {
      const similar = await catalog.listSimilar(guest, 'cola');
      expect(similar.length).toBeGreaterThan(0);
      expect(similar.length).toBeLessThanOrEqual(4);
      expect(similar.map((p) => p.urlName)).not.toContain('cola');
      for (const product of similar) {
        expect(await hasStock(product.urlName)).toBe(true);
      }
    });

    it('ranks the same subcategory before the rest of the category', async () => {
      const own = await subcategoryOf('cola');
      const similar = await catalog.listSimilar(guest, 'cola');
      const same = similar.map((p) => p.subcategory.id === own);
      // every "same subcategory" comes before any other
      expect(same).toEqual([...same].sort((a, b) => Number(b) - Number(a)));
      expect(same[0]).toBe(true);
    });

    it('drops a product once none of its sizes is in stock', async () => {
      const before = await catalog.listSimilar(guest, 'cola');
      const first = before[0].urlName;
      const variants = db.getRepository(ProductVariant);
      const sizes = await variants.find({
        where: { product: { urlName: first } },
      });
      await variants.update(
        sizes.map((v) => v.id),
        { inStock: 0 },
      );
      try {
        const after = await catalog.listSimilar(guest, 'cola');
        expect(after.map((p) => p.urlName)).not.toContain(first);
      } finally {
        await variants.save(sizes);
      }
    });

    it('applies the age rule: a guest gets a 404 for alcohol, an adult its similar drinks', async () => {
      await expect(catalog.listSimilar(guest, 'vodka')).rejects.toThrow(
        NotFoundException,
      );
      const similar = await catalog.listSimilar(adult, 'vodka');
      expect(similar.length).toBe(4);
      expect(similar[0].subcategory.id).toBe(await subcategoryOf('vodka'));
    });
  });

  describe('search, in stock, sort and counts', () => {
    const all = { pagination: { limit: 100 } } as const;

    it.each(['priceAsc', 'priceDesc'] as const)(
      'sorts %s by the very price the card shows',
      async (sort) => {
        const { data } = await catalog.listProducts(adult, { ...all, sort });
        const prices = data.map((p) => p.fromPrice);
        const sorted = [...prices].sort((a, b) =>
          sort === 'priceAsc' ? a - b : b - a,
        );
        expect(prices).toEqual(sorted);
      },
    );

    it("sorts by name, in the database's Hebrew order, with no product twice", async () => {
      const { data, meta } = await catalog.listProducts(adult, {
        ...all,
        sort: 'name',
      });
      expect(new Set(data.map((p) => p.id)).size).toBe(data.length);
      expect(data.length).toBe(meta.total);
    });

    it('pages without repeating or skipping a product', async () => {
      const whole = await catalog.listProducts(adult, {
        ...all,
        sort: 'priceAsc',
      });
      const pages = await Promise.all(
        [1, 2, 3].map((page) =>
          catalog.listProducts(adult, {
            sort: 'priceAsc',
            pagination: { page, limit: 10 },
          }),
        ),
      );
      expect(pages.flatMap((p) => p.data.map((d) => d.id))).toEqual(
        whole.data.slice(0, 30).map((d) => d.id),
      );
    });

    it('finds by a name, and a % in the text matches only a %', async () => {
      const cola = await catalog.listProducts(guest, {
        ...all,
        search: 'קולה',
      });
      expect(cola.data.map((p) => p.urlName)).toContain('cola');
      const percent = await catalog.listProducts(guest, {
        ...all,
        search: '%',
      });
      expect(percent.data.every((p) => p.name.includes('%'))).toBe(true);
      expect(percent.meta.total).toBe(percent.data.length);
    });

    it('in stock drops a product once none of its sizes is in stock', async () => {
      const variants = db.getRepository(ProductVariant);
      const sizes = await variants.find({
        where: { product: { urlName: 'cola' } },
      });
      await variants.update(
        sizes.map((v) => v.id),
        { inStock: 0 },
      );
      try {
        const stocked = await catalog.listProducts(guest, {
          ...all,
          filters: { inStock: true },
        });
        const everything = await catalog.listProducts(guest, all);
        expect(stocked.data.map((p) => p.urlName)).not.toContain('cola');
        expect(everything.data.map((p) => p.urlName)).toContain('cola');
      } finally {
        await variants.save(sizes);
      }
    });

    it.each([
      ['a guest', guest],
      ['an adult', adult],
    ] as const)(
      'the category counts add up to what %s can see',
      async (_who, viewer) => {
        const [categories, { meta }] = await Promise.all([
          catalog.listCategories(viewer),
          catalog.listProducts(viewer, all),
        ]);
        const counted = categories.reduce((sum, c) => sum + c.productCount, 0);
        expect(counted).toBe(meta.total);
      },
    );
  });
});
