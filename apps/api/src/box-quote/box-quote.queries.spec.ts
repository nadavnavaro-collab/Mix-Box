import { DataSource, type EntityManager } from 'typeorm';
import { BOX_ENTITIES } from '../boxes/entities';
import { CATALOG_ENTITIES } from '../catalog/entities';
import { quoteVariantsQuery, essentialsUnavailable } from './box-quote.queries';

/** A real Postgres query builder, never connected: the SQL comes from the entity metadata. */
const sql = new DataSource({
  type: 'postgres',
  entities: [...CATALOG_ENTITIES, ...BOX_ENTITIES],
});
beforeAll(async () => {
  await (
    sql as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
});

describe('quoteVariantsQuery', () => {
  const query = (age: 'unknown' | 'adult') =>
    quoteVariantsQuery(sql.manager, [10, 20], { age });

  it('loads only the asked sizes that are for sale', () => {
    const text = query('unknown').getQuery();
    expect(text).toContain('"variant"."id" IN (:...variantIds)');
    expect(text).toContain('"variant"."isForSale" = true');
    expect(query('unknown').getParameters()).toMatchObject({
      variantIds: [10, 20],
    });
  });

  it('hides alcohol and adult-themed products from a viewer without an 18+ declaration', () => {
    expect(query('unknown').getQuery()).toContain(
      '(("category"."isAlcoholic" = false AND "product"."isAdultThemed" = false) OR :adult)',
    );
    expect(query('unknown').getParameters()).toMatchObject({ adult: false });
    expect(query('adult').getParameters()).toMatchObject({ adult: true });
  });
});

describe('essentialsUnavailable', () => {
  /**
   * A manager whose box lookup is given and whose query answers two
   * questions in turn: does the recipe have essentials, and is any in stock.
   */
  function fakeManager(box: { id: number } | null, answers: boolean[] = []) {
    const calls: unknown[][] = [];
    const builder: Record<string, unknown> = {};
    for (const step of [
      'innerJoin',
      'where',
      'andWhere',
      'subQuery',
      'select',
      'from',
    ]) {
      builder[step] = (...args: unknown[]) => {
        calls.push([step, ...args]);
        return builder;
      };
    }
    builder['clone'] = () => builder;
    builder['getQuery'] = () => '(stocked)';
    const getExists = jest.fn();
    for (const answer of answers) getExists.mockResolvedValueOnce(answer);
    builder['getExists'] = getExists;
    const manager = {
      findOne: jest.fn().mockResolvedValue(box),
      createQueryBuilder: () => builder,
    } as unknown as EntityManager;
    return { manager, calls };
  }

  it('is null for an unknown or inactive box', async () => {
    expect(
      await essentialsUnavailable(fakeManager(null).manager, 'nope'),
    ).toBeNull();
  });

  it('asks the catalog’s inStock scope, not a copy of it', async () => {
    const { manager, calls } = fakeManager({ id: 1 }, [true, false]);
    await essentialsUnavailable(manager, 'pre-game');
    expect(calls).toContainEqual([
      'andWhere',
      'stocked.isForSale = true AND stocked.inStock > 0',
    ]);
    expect(calls).toContainEqual(['andWhere', 'EXISTS (stocked)']);
  });

  it.each([
    ['every essential sold out', [true, false], true],
    // the napkins case: cups sold out, napkins in stock — not excused, so a
    // shopper who removes the napkins loses the discount
    ['one essential still in stock', [true, true], false],
    ['no essentials in the recipe', [false, false], false],
  ])('%s → %s', async (_case, answers, unavailable) => {
    const { manager } = fakeManager({ id: 1 }, answers as boolean[]);
    expect(await essentialsUnavailable(manager, 'pre-game')).toBe(unavailable);
  });
});
