import { BoxGroup, BoxQuantityType, ContentUnit } from '@mixbox/contracts';
import {
  type RecipeLine,
  type RecipeProduct,
  validateRecipe,
} from './validate-recipe';

const p = (
  urlName: string,
  group: BoxGroup,
  extra: Partial<RecipeProduct> = {},
): RecipeProduct => ({
  urlName,
  subcategory: urlName,
  group,
  isAlcoholic: false,
  isAdultThemed: false,
  contentUnit: ContentUnit.ML,
  ...extra,
});

const cola = p('cola', BoxGroup.DRINKS, { subcategory: 'soft-drinks-classic' });
const water = p('water', BoxGroup.DRINKS, { subcategory: 'water' });
const beer = p('beer', BoxGroup.DRINKS, { isAlcoholic: true });
const freeBeer = p('free-beer', BoxGroup.DRINKS);
const chips = p('chips', BoxGroup.SNACKS, {
  contentUnit: ContentUnit.G,
  subcategory: 'salty-snacks',
});
const PIECE = { contentUnit: ContentUnit.PIECE };
const cards = p('cards', BoxGroup.GAMES, PIECE);
const drinkingGame = p('drinking-game', BoxGroup.GAMES, {
  ...PIECE,
  isAdultThemed: true,
});
const napkins = p('napkins', BoxGroup.ESSENTIALS, PIECE);

const line = (product: RecipeProduct, extra: Partial<RecipeLine> = {}) => ({
  product,
  quantityType: BoxQuantityType.PER_PERSON,
  amount: 1,
  ...extra,
});

const VALID: RecipeLine[] = [
  line(cola, { isFlexible: true }),
  line(water),
  line(beer, { amount: 495, maxPerPerson: 660, alternative: freeBeer }),
  line(chips, { isFlexible: true }),
  line(cards, { quantityType: BoxQuantityType.FIXED }),
  line(napkins),
];

const without = (urlName: string) =>
  VALID.filter((l) => l.product.urlName !== urlName);
const replace = (urlName: string, next: RecipeLine) =>
  VALID.map((l) => (l.product.urlName === urlName ? next : l));

describe('validateRecipe', () => {
  it('accepts a recipe that keeps every rule', () => {
    expect(validateRecipe(VALID)).toEqual([]);
  });

  it('needs every core group', () => {
    expect(validateRecipe(without('cards'))).toEqual([
      'missing core groups: GAMES',
    ]);
  });

  it('needs water and a soft drink next to alcohol', () => {
    expect(validateRecipe(without('water'))).toEqual([
      'a box with alcohol needs water',
    ]);
    expect(validateRecipe(without('cola'))).toEqual([
      'a box with alcohol needs a soft drink',
    ]);
  });

  it('compares the maximum per person, also on a per-group line', () => {
    // 700 ml per 4 people is 175 ml each: within a 200 ml maximum
    const shared = line(beer, {
      quantityType: BoxQuantityType.PER_GROUP,
      amount: 700,
      groupSize: 4,
      maxPerPerson: 200,
      alternative: freeBeer,
    });
    expect(validateRecipe(replace('beer', shared))).toEqual([]);
  });

  it('refuses alcohol as a fixed amount', () => {
    const fixed = line(beer, {
      quantityType: BoxQuantityType.FIXED,
      amount: 700,
      maxPerPerson: 1000,
      alternative: freeBeer,
    });
    expect(validateRecipe(replace('beer', fixed))).toEqual([
      'beer: alcohol is per person or per group, never a fixed amount',
    ]);
  });

  it('does not count an alcohol-free beer as the soft drink', () => {
    const recipe = [...without('cola'), line(freeBeer)];
    expect(validateRecipe(recipe)).toEqual([
      'a box with alcohol needs a soft drink',
    ]);
  });

  it('needs alcohol to have a maximum and an alternative in the same unit', () => {
    expect(
      validateRecipe(replace('beer', line(beer, { amount: 495 }))),
    ).toEqual([
      'beer: alcohol needs a per-person maximum at least its amount per person; nothing else has one',
      'beer: alcohol or an adult-themed product needs an alternative that is neither, in the same unit; nothing else has one',
    ]);
  });

  it('needs an adult-themed game to have an alternative that is not', () => {
    const errors = validateRecipe(replace('cards', line(drinkingGame)));
    expect(errors).toEqual([
      'drinking-game: alcohol or an adult-themed product needs an alternative that is neither, in the same unit; nothing else has one',
    ]);
    expect(
      validateRecipe(
        replace('cards', line(drinkingGame, { alternative: cards })),
      ),
    ).toEqual([]);
  });

  it('lets only the flexible subcategories be flexible', () => {
    expect(
      validateRecipe(replace('cards', line(cards, { isFlexible: true }))),
    ).toEqual([
      'cards: only these subcategories can be flexible: soft-drinks-classic, mixers, water, salty-snacks, sweets',
    ]);
  });

  it('checks the quantity rule of each line', () => {
    expect(
      validateRecipe(
        replace('napkins', line(napkins, { amount: 0, groupSize: 8 })),
      ),
    ).toEqual([
      'napkins: amount must be above 0',
      'napkins: a per-group line needs a group size of 2 or more, and only it',
    ]);
  });

  it('lists each product once', () => {
    expect(validateRecipe([...VALID, line(chips)])).toEqual([
      'each product appears once',
    ]);
  });
});
