import type { EntityManager } from 'typeorm';
import { BoxGroup, BoxQuantityType, ContentUnit } from '@mixbox/contracts';
import { BoxRule } from '../entities/box-rule.entity';
import { Box } from '../entities/box.entity';
import { listOffSale, seedBoxes } from './seed-boxes';

const product = (
  id: number,
  urlName: string,
  subcategory: string,
  boxGroup: BoxGroup,
  {
    isAlcoholic = false,
    contentUnit = ContentUnit.ML as ContentUnit,
  }: { isAlcoholic?: boolean; contentUnit?: ContentUnit } = {},
) => ({
  id,
  urlName,
  isAdultThemed: false,
  contentUnit,
  subcategory: { urlName: subcategory, category: { boxGroup, isAlcoholic } },
});

const PRODUCTS = [
  product(1, 'cola', 'soft-drinks-classic', BoxGroup.DRINKS),
  product(2, 'lager-beer', 'beer', BoxGroup.DRINKS, { isAlcoholic: true }),
  product(3, 'alcohol-free-beer', 'alcohol-free', BoxGroup.DRINKS),
  product(4, 'mineral-water', 'water', BoxGroup.DRINKS),
  product(5, 'salted-chips', 'salty-snacks', BoxGroup.SNACKS, {
    contentUnit: ContentUnit.G,
  }),
  product(6, 'icebreaker-cards', 'card-games', BoxGroup.GAMES, {
    contentUnit: ContentUnit.PIECE,
  }),
  product(7, 'napkins', 'disposables', BoxGroup.ESSENTIALS, {
    contentUnit: ContentUnit.PIECE,
  }),
];

function fakeManager({ exists = false } = {}) {
  return {
    find: jest.fn((entity: unknown) =>
      Promise.resolve(entity === BoxRule ? [] : PRODUCTS),
    ),
    findOneBy: jest.fn().mockResolvedValue(exists ? { id: 3 } : null),
    insert: jest.fn((...[entity]: unknown[]) =>
      Promise.resolve({ identifiers: entity === Box ? [{ id: 10 }] : [] }),
    ),
  };
}

const PER_PERSON = BoxQuantityType.PER_PERSON;
const FIXED = BoxQuantityType.FIXED;

/** A recipe that keeps every box rule. */
const VALID = [
  { product: 'cola', quantityType: PER_PERSON, amount: 750, isFlexible: true },
  {
    product: 'lager-beer',
    quantityType: PER_PERSON,
    amount: 495,
    maxPerPerson: 660,
    alternative: 'alcohol-free-beer',
  },
  { product: 'mineral-water', quantityType: PER_PERSON, amount: 500 },
  { product: 'salted-chips', quantityType: PER_PERSON, amount: 50 },
  { product: 'icebreaker-cards', quantityType: FIXED, amount: 1 },
  { product: 'napkins', quantityType: PER_PERSON, amount: 3 },
];

const recipes = (rules: object[], extra: object = {}) => ({
  boxes: [
    {
      urlName: 'friends-night',
      name: 'Friends Night Box',
      title: 'ערב חברים',
      description: '…',
      imagePath: '/boxes/friends-night.svg',
      fixedParticipants: null,
      rules,
      ...extra,
    },
  ],
});

const run = (manager: ReturnType<typeof fakeManager>, json: unknown) =>
  seedBoxes(manager as unknown as EntityManager, json);

describe('seedBoxes', () => {
  it('creates a new box with its rules, by product id', async () => {
    const manager = fakeManager();
    const result = await run(manager, recipes(VALID));

    expect(result).toEqual({ created: ['friends-night'], offSale: [] });
    expect(manager.insert).toHaveBeenNthCalledWith(
      1,
      Box,
      expect.objectContaining({ urlName: 'friends-night' }),
    );
    const [entity, rows] = manager.insert.mock.calls[1] as [unknown, object[]];
    expect(entity).toBe(BoxRule);
    expect(rows.slice(0, 2)).toEqual([
      expect.objectContaining({
        boxId: 10,
        productId: 1,
        isFlexible: true,
        alternativeProductId: null,
      }),
      expect.objectContaining({
        boxId: 10,
        productId: 2,
        isFlexible: false,
        maxPerPerson: 660,
        alternativeProductId: 3,
      }),
    ]);
  });

  it('leaves a box that already exists alone, so a re-run never undoes an edit', async () => {
    const manager = fakeManager({ exists: true });
    const result = await run(manager, recipes(VALID));
    expect(result.created).toEqual([]);
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('fails on a product the catalog does not have', async () => {
    await expect(
      run(
        fakeManager(),
        recipes([
          ...VALID,
          { product: 'unicorn', quantityType: FIXED, amount: 1 },
        ]),
      ),
    ).rejects.toThrow('Box friends-night: unknown product "unicorn"');
  });

  it('refuses a recipe that breaks the box rules, before writing anything', async () => {
    const manager = fakeManager();
    const noGame = VALID.filter((rule) => rule.product !== 'icebreaker-cards');
    await expect(run(manager, recipes(noGame))).rejects.toThrow(
      'Box friends-night: missing core groups: GAMES',
    );
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('refuses a box description over 300 characters, since the box search sends it to the model (S31)', async () => {
    await expect(
      run(fakeManager(), recipes(VALID, { description: 'א'.repeat(301) })),
    ).rejects.toThrow('Invalid box recipes');
  });

  it('refuses a file of the wrong shape', async () => {
    await expect(
      run(fakeManager(), recipes(VALID, { colour: 'pink' })),
    ).rejects.toThrow('Invalid box recipes');
    await expect(
      run(
        fakeManager(),
        recipes([{ ...VALID[0], quantityType: 'PER_DAY' }, ...VALID.slice(1)]),
      ),
    ).rejects.toThrow('Invalid box recipes');
  });
});

describe('listOffSale', () => {
  it('lists the rules whose preferred product has no size for sale', () => {
    const rule = (box: string, urlName: string, forSale: boolean[]) => ({
      box: { urlName: box },
      product: {
        urlName,
        variants: forSale.map((isForSale) => ({ isForSale })),
      },
    });
    expect(
      listOffSale([
        rule('friends-night', 'cola', [false, true]),
        rule('friends-night', 'popcorn', [false]),
        rule('chill', 'gone', []),
      ]),
    ).toEqual(['friends-night: popcorn', 'chill: gone']);
  });
});
