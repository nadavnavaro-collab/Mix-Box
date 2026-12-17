import { BoxQuantityType, ContentUnit } from '@mixbox/contracts';
import { DataSource } from 'typeorm';
import { product, variant } from '../catalog/catalog.fixtures';
import { CATALOG_ENTITIES } from '../catalog/entities';
import {
  CANDIDATES_PER_SUBCATEGORY,
  candidateRanking,
  toEngineProduct,
  toEngineRule,
} from './box-packing';
import { BOX_ENTITIES } from './entities';
import { BoxRule } from './entities/box-rule.entity';

/**
 * A real Postgres query builder, never connected: TypeORM writes the SQL from
 * the entity metadata, so a misspelled column shows up in the text.
 */
const sql = new DataSource({
  type: 'postgres',
  entities: [...CATALOG_ENTITIES, ...BOX_ENTITIES],
});
beforeAll(async () => {
  await (
    sql as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
});

describe('candidateRanking', () => {
  const ranking = (age: 'unknown' | 'adult') =>
    candidateRanking(
      sql.manager,
      { categoryIds: [1, 4], recipeIds: [7, 9] },
      { age },
    );

  it('ranks inside each subcategory by price per unit, then id, and keeps the best few', () => {
    const text = ranking('unknown').getQuery();
    expect(text).toContain(
      'ROW_NUMBER() OVER (PARTITION BY "subcategory"."id" ORDER BY MIN("variant"."price" / ("variant"."itemsPerPack" * "variant"."contentPerItem")), "product"."id") AS "rank"',
    );
    expect(text).toContain('"ranked" WHERE ranked.rank <= :perSubcategory');
    expect(ranking('unknown').getParameters()).toMatchObject({
      categoryIds: [1, 4],
      perSubcategory: CANDIDATES_PER_SUBCATEGORY,
    });
  });

  it('leaves the recipe’s own products out, so they take no candidate’s place', () => {
    expect(ranking('unknown').getQuery()).toContain(
      '"product"."id" NOT IN (:...recipeIds)',
    );
    expect(ranking('unknown').getParameters()).toMatchObject({
      recipeIds: [7, 9],
    });
  });

  it('joins only sizes in stock, through the shared rule, once', () => {
    const text = ranking('unknown').getQuery();
    expect(text).toContain(
      'INNER JOIN "product_variant" "variant" ON "variant"."productId"="product"."id" AND ("variant"."isForSale" = true AND "variant"."inStock" > 0)',
    );
    expect(text).not.toContain('EXISTS');
  });

  it('applies the age rule, adult-themed products included', () => {
    expect(ranking('unknown').getQuery()).toContain(
      '(("category"."isAlcoholic" = false AND "product"."isAdultThemed" = false) OR :adult)',
    );
    expect(ranking('unknown').getParameters()).toMatchObject({ adult: false });
    expect(ranking('adult').getParameters()).toMatchObject({ adult: true });
  });
});

describe('engine shapes', () => {
  it('gives the engine a product with its category and sizes', () => {
    const cola = product({
      subcategoryId: 2,
      isAdultThemed: false,
      variants: [
        variant({
          id: 1,
          itemsPerPack: 6,
          contentPerItem: 330,
          price: 1500,
          inStock: 4,
        }),
      ],
    });
    Object.assign(cola.subcategory, { categoryId: 1 });
    expect(toEngineProduct(cola)).toEqual({
      id: 7,
      name: 'קולה',
      subcategoryId: 2,
      categoryId: 1,
      group: 'DRINKS',
      isAlcoholic: false,
      isAdultThemed: false,
      contentUnit: ContentUnit.ML,
      variants: [
        {
          id: 1,
          itemsPerPack: 6,
          contentPerItem: 330,
          price: 1500,
          inStock: 4,
        },
      ],
    });
  });

  it('gives the engine a rule without the stored ids', () => {
    const rule = Object.assign(new BoxRule(), {
      id: 9,
      boxId: 3,
      productId: 7,
      quantityType: BoxQuantityType.PER_GROUP,
      amount: 1,
      groupSize: 4,
      maxPerPerson: null,
      alternativeProductId: null,
      isFlexible: true,
    });
    expect(toEngineRule(rule)).toEqual({
      productId: 7,
      quantityType: BoxQuantityType.PER_GROUP,
      amount: 1,
      groupSize: 4,
      maxPerPerson: null,
      alternativeProductId: null,
      isFlexible: true,
    });
  });
});
