import type { BoxGroup, ContentUnit } from '@mixbox/contracts';
import type { BoxRecipeDto } from './box-recipe.dto';
import type { RecipeLine, RecipeProduct } from './validate-recipe';

/** What a recipe needs from a catalog product. */
export interface CatalogProduct {
  id: number;
  urlName: string;
  isAdultThemed: boolean;
  contentUnit: ContentUnit;
  subcategory: {
    urlName: string;
    category: { boxGroup: BoxGroup; isAlcoholic: boolean };
  };
}

export interface ResolvedRule {
  productId: number;
  alternativeProductId: number | null;
  quantityType: RecipeLine['quantityType'];
  amount: number;
  groupSize: number | null;
  maxPerPerson: number | null;
  isFlexible: boolean;
}

export interface ResolvedRecipe {
  /** For `validateRecipe`. */
  lines: RecipeLine[];
  /** For the database. */
  rules: ResolvedRule[];
}

/** Turns a recipe's url names into products; throws on one the catalog lacks. */
export function resolveRecipe(
  recipe: BoxRecipeDto,
  products: CatalogProduct[],
): ResolvedRecipe {
  const find = (urlName: string) => {
    const product = products.find((p) => p.urlName === urlName);
    if (!product) {
      throw new Error(`Box ${recipe.urlName}: unknown product "${urlName}"`);
    }
    return product;
  };
  const asRecipeProduct = (product: CatalogProduct): RecipeProduct => ({
    urlName: product.urlName,
    subcategory: product.subcategory.urlName,
    group: product.subcategory.category.boxGroup,
    isAlcoholic: product.subcategory.category.isAlcoholic,
    isAdultThemed: product.isAdultThemed,
    contentUnit: product.contentUnit,
  });

  const resolved = recipe.rules.map((rule) => {
    const product = find(rule.product);
    const alternative = rule.alternative ? find(rule.alternative) : null;
    const common = {
      quantityType: rule.quantityType,
      amount: rule.amount,
      groupSize: rule.groupSize ?? null,
      maxPerPerson: rule.maxPerPerson ?? null,
      isFlexible: rule.isFlexible ?? false,
    };
    return {
      line: {
        ...common,
        product: asRecipeProduct(product),
        alternative: alternative && asRecipeProduct(alternative),
      },
      rule: {
        ...common,
        productId: product.id,
        alternativeProductId: alternative?.id ?? null,
      },
    };
  });
  return {
    lines: resolved.map((r) => r.line),
    rules: resolved.map((r) => r.rule),
  };
}
