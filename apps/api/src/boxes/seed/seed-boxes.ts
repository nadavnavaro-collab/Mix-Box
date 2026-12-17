import { EntityManager, In } from 'typeorm';
import { Product } from '../../catalog/entities/product.entity';
import { BoxRule } from '../entities/box-rule.entity';
import { Box } from '../entities/box.entity';
import { parseBoxRecipes } from '../recipe/box-recipe.dto';
import { resolveRecipe } from '../recipe/resolve-recipe';
import { validateRecipe } from '../recipe/validate-recipe';

export interface SeedBoxesResult {
  /** urlNames of the boxes this run created. */
  created: string[];
  /** `box: product` for every rule whose preferred product isn't for sale. */
  offSale: string[];
}

/**
 * Loads the ready-made boxes after the catalog, for development and the first
 * release. Insert-only: once a box exists the database owns it, so a re-run
 * never undoes an edit; every recipe is checked (shape, products, box rules)
 * before anything is written.
 */
export async function seedBoxes(
  manager: EntityManager,
  json: unknown,
): Promise<SeedBoxesResult> {
  const { boxes } = parseBoxRecipes(json);
  const urlNames = boxes.flatMap(({ rules }) =>
    rules.flatMap(({ product, alternative }) =>
      alternative ? [product, alternative] : [product],
    ),
  );
  const products = await manager.find(Product, {
    where: { urlName: In(urlNames) },
    relations: { subcategory: { category: true } },
  });

  const resolved = boxes.map((recipe) => {
    const { lines, rules } = resolveRecipe(recipe, products);
    const errors = validateRecipe(lines);
    if (errors.length > 0) {
      throw new Error(`Box ${recipe.urlName}: ${errors.join('; ')}`);
    }
    return { recipe, rules };
  });

  const created: string[] = [];
  for (const { recipe, rules } of resolved) {
    if (await manager.findOneBy(Box, { urlName: recipe.urlName })) continue;
    const { urlName, name, title, description, imagePath, fixedParticipants } =
      recipe;
    const { identifiers } = await manager.insert(Box, {
      urlName,
      name,
      title,
      description,
      imagePath,
      fixedParticipants,
    });
    const boxId = identifiers[0].id as number;
    await manager.insert(
      BoxRule,
      rules.map((rule) => ({ ...rule, boxId })),
    );
    created.push(recipe.urlName);
  }
  return { created, offSale: await offSaleRules(manager) };
}

/** Rules whose preferred product has no size for sale: for the content team. */
export async function offSaleRules(manager: EntityManager): Promise<string[]> {
  const rules = await manager.find(BoxRule, {
    relations: { box: true, product: { variants: true } },
    order: { boxId: 'ASC', id: 'ASC' },
  });
  return listOffSale(rules);
}

export const listOffSale = (
  rules: {
    box: { urlName: string };
    product: { urlName: string; variants: { isForSale: boolean }[] };
  }[],
) =>
  rules
    .filter(({ product }) => !product.variants.some((v) => v.isForSale))
    .map(({ box, product }) => `${box.urlName}: ${product.urlName}`);
