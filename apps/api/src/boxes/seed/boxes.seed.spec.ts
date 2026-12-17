import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MIN_PARTICIPANTS } from '@mixbox/contracts';
import type { CatalogSeed } from '../../catalog/seed/seed-catalog';
import { parseBoxRecipes } from '../recipe/box-recipe.dto';
import {
  FLEXIBLE_SUBCATEGORIES,
  type RecipeProduct,
  validateRecipe,
} from '../recipe/validate-recipe';

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(join(__dirname, path), 'utf8'));
const catalog = readJson<CatalogSeed>('../../catalog/seed/catalog.seed.json');
const { boxes } = parseBoxRecipes(readJson<unknown>('boxes.seed.json'));
const WEB_PUBLIC = join(__dirname, '../../../../web/public');

const product = (urlName: string): RecipeProduct => {
  const found = catalog.products.find((p) => p.urlName === urlName);
  if (!found) throw new Error(`unknown product ${urlName}`);
  const category = catalog.categories.find((c) =>
    c.subcategories.some((s) => s.urlName === found.subcategory),
  );
  if (!category) throw new Error(`no category for ${urlName}`);
  return {
    urlName,
    subcategory: found.subcategory,
    group: category.boxGroup,
    isAlcoholic: category.isAlcoholic,
    isAdultThemed: found.isAdultThemed ?? false,
    contentUnit: found.contentUnit,
  };
};

describe('boxes seed', () => {
  it('has the seven ready-made boxes of the mission, then the six added for variety', () => {
    expect(boxes.map((b) => b.name)).toEqual([
      'Friends Night Box',
      'Pre-Game Box',
      'Beer Pong Box',
      'Game Night Box',
      'Date Night Box',
      'Couples Games Box',
      'Chill Box',
      'Cocktail Night Box',
      'Birthday Box',
      'Movie Night Box',
      'Game Day Box',
      'Bachelor Party Box',
      'Family Friday Box',
    ]);
  });

  it('keeps Date Night and Couples Games at 2 and the rest open', () => {
    const fixed = Object.fromEntries(
      boxes.map((b) => [b.urlName, b.fixedParticipants]),
    );
    expect(fixed).toEqual({
      'friends-night': null,
      'pre-game': null,
      'beer-pong': null,
      'game-night': null,
      'date-night': MIN_PARTICIPANTS,
      'couples-games': MIN_PARTICIPANTS,
      chill: null,
      'cocktail-night': null,
      birthday: null,
      'movie-night': null,
      'game-day': null,
      'bachelor-party': null,
      'family-friday': null,
    });
  });

  it.each(boxes)('$name has an illustration in apps/web/public', (box) => {
    expect(existsSync(join(WEB_PUBLIC, box.imagePath))).toBe(true);
  });

  it.each(boxes)('$name keeps every box rule', (box) => {
    const errors = validateRecipe(
      box.rules.map(({ product: urlName, alternative, ...rule }) => ({
        ...rule,
        product: product(urlName),
        alternative: alternative ? product(alternative) : null,
      })),
    );
    expect(errors).toEqual([]);
  });

  it('marks the drinking game adult-themed', () => {
    expect(product('party-card-game').isAdultThemed).toBe(true);
  });

  it('makes every line of a flexible subcategory flexible, and nothing else', () => {
    const lines = boxes.flatMap((box) =>
      box.rules.map((rule) => ({ rule, item: product(rule.product) })),
    );
    for (const { rule, item } of lines) {
      expect([item.urlName, !!rule.isFlexible]).toEqual([
        item.urlName,
        FLEXIBLE_SUBCATEGORIES.includes(item.subcategory),
      ]);
    }
  });
});
