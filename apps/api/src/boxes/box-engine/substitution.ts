import type { EngineProduct } from './types';

/**
 * Where to look for a product to make up what the regular size ran short of,
 * in order. A new step is one line here.
 */
export const SUBSTITUTION_STEPS: ((
  original: EngineProduct,
  candidate: EngineProduct,
) => boolean)[] = [
  (original, candidate) => candidate.subcategoryId === original.subcategoryId,
  (original, candidate) => candidate.categoryId === original.categoryId,
];

/**
 * Products that may stand in for the original, one list per step: same unit
 * (the rule's amount is in it), not adult-themed, never crossing alcohol, never alcohol for a
 * viewer without a declaration, not a product the box already uses, and
 * each product only in its first step.
 */
export function substituteCandidates(
  original: EngineProduct,
  catalog: EngineProduct[],
  { adult, used }: { adult: boolean; used: ReadonlySet<number> },
): EngineProduct[][] {
  const allowed = catalog.filter(
    (candidate) =>
      !used.has(candidate.id) &&
      !candidate.isAdultThemed &&
      candidate.contentUnit === original.contentUnit &&
      candidate.isAlcoholic === original.isAlcoholic &&
      (adult || !candidate.isAlcoholic),
  );
  const seen = new Set<number>();
  return SUBSTITUTION_STEPS.map((matches) =>
    allowed.filter((candidate) => {
      if (seen.has(candidate.id) || !matches(original, candidate)) return false;
      seen.add(candidate.id);
      return true;
    }),
  );
}
