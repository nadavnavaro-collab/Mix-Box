import { BoxGroup, BoxQuantityType, ContentUnit } from '@mixbox/contracts';

/** What the box rules need to know about a product. */
export interface RecipeProduct {
  urlName: string;
  subcategory: string;
  group: BoxGroup;
  isAlcoholic: boolean;
  isAdultThemed: boolean;
  contentUnit: ContentUnit;
}

export interface RecipeLine {
  product: RecipeProduct;
  quantityType: BoxQuantityType;
  amount: number;
  groupSize?: number | null;
  maxPerPerson?: number | null;
  alternative?: RecipeProduct | null;
  isFlexible?: boolean;
}

/** Subcategories a flexible line may draw from; any other line is fixed. */
export const FLEXIBLE_SUBCATEGORIES: readonly string[] = [
  'soft-drinks-classic',
  'mixers',
  'water',
  'salty-snacks',
  'sweets',
];
/** What counts as the soft drink a box with alcohol must have. */
export const SOFT_DRINK_SUBCATEGORIES: readonly string[] = [
  'soft-drinks-classic',
];
export const WATER_SUBCATEGORY = 'water';

const forAdults = (p: RecipeProduct) => p.isAlcoholic || p.isAdultThemed;

/** A line's amount for one participant: a per-group amount is shared. */
const perPerson = (l: RecipeLine) =>
  l.quantityType === BoxQuantityType.PER_GROUP
    ? l.amount / (l.groupSize ?? 1)
    : l.amount;

/** The rules each line must keep, one per row. */
const LINE_RULES: [string, (line: RecipeLine) => boolean][] = [
  ['amount must be above 0', (l) => l.amount > 0],
  [
    'a per-group line needs a group size of 2 or more, and only it',
    (l) =>
      (l.quantityType === BoxQuantityType.PER_GROUP) ===
        (l.groupSize != null) &&
      (l.groupSize == null || l.groupSize >= 2),
  ],
  [
    'alcohol is per person or per group, never a fixed amount',
    (l) => !l.product.isAlcoholic || l.quantityType !== BoxQuantityType.FIXED,
  ],
  [
    'alcohol needs a per-person maximum at least its amount per person; nothing else has one',
    (l) =>
      l.product.isAlcoholic
        ? (l.maxPerPerson ?? 0) >= perPerson(l)
        : l.maxPerPerson == null,
  ],
  [
    'alcohol or an adult-themed product needs an alternative that is neither, in the same unit; nothing else has one',
    (l) =>
      forAdults(l.product)
        ? !!l.alternative &&
          !forAdults(l.alternative) &&
          l.alternative.contentUnit === l.product.contentUnit
        : !l.alternative,
  ],
  [
    `only these subcategories can be flexible: ${FLEXIBLE_SUBCATEGORIES.join(', ')}`,
    (l) =>
      !l.isFlexible || FLEXIBLE_SUBCATEGORIES.includes(l.product.subcategory),
  ],
];

/**
 * The box rules: every recipe — seeded now, uploaded later — goes through
 * here, so a box can't skip them. Returns what is wrong, empty when valid.
 */
export function validateRecipe(lines: RecipeLine[]): string[] {
  const errors = lines.flatMap((line) =>
    LINE_RULES.filter(([, ok]) => !ok(line)).map(
      ([message]) => `${line.product.urlName}: ${message}`,
    ),
  );
  const products = lines.map((l) => l.product);
  const urlNames = products.map((p) => p.urlName);
  if (new Set(urlNames).size !== urlNames.length) {
    errors.push('each product appears once');
  }
  const groups = new Set(products.map((p) => p.group));
  const missing = Object.values(BoxGroup).filter((g) => !groups.has(g));
  if (missing.length > 0) {
    errors.push(`missing core groups: ${missing.join(', ')}`);
  }
  if (products.some((p) => p.isAlcoholic)) {
    if (!products.some((p) => p.subcategory === WATER_SUBCATEGORY)) {
      errors.push('a box with alcohol needs water');
    }
    if (
      !products.some((p) => SOFT_DRINK_SUBCATEGORIES.includes(p.subcategory))
    ) {
      errors.push('a box with alcohol needs a soft drink');
    }
  }
  return errors;
}
