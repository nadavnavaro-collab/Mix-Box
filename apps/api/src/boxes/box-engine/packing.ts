import { bySize, defaultVariant, packSize } from '../../catalog/catalog.mapper';
import { inHundredths, toHundredths } from './quantity';
import type { EngineProduct, EngineVariant } from './types';

export interface Part {
  variant: EngineVariant;
  packages: number;
}

const sizeOf = (variant: EngineVariant) => inHundredths(packSize(variant));

export const packagesFor = (variant: EngineVariant, amount: number) =>
  Math.ceil(inHundredths(amount) / sizeOf(variant));

export const costOf = (parts: Part[]) =>
  parts.reduce((sum, p) => sum + p.packages * p.variant.price, 0);

export const contentOf = (parts: Part[]) =>
  parts.reduce((sum, p) => sum + p.packages * sizeOf(p.variant), 0);

const coveredByStock = (parts: Part[]) =>
  parts.every((p) => p.variant.inStock >= p.packages);

/** Agorot per hundredth of the content unit: compares sizes and products. */
export const unitPrice = (parts: Part[]) => costOf(parts) / contentOf(parts);

/** Cheaper first, then less left over, then fewer sizes. */
const byPrice = (a: Part[], b: Part[]) =>
  costOf(a) - costOf(b) || contentOf(a) - contentOf(b) || a.length - b.length;

/** The best by `byPrice`; a full tie keeps the earlier (smaller) pack. */
const cheapest = (options: Part[][]) =>
  options.reduce<Part[] | null>(
    (best, option) => (best && byPrice(best, option) <= 0 ? best : option),
    null,
  );

const single = (variant: EngineVariant, amount: number): Part[] => [
  { variant, packages: packagesFor(variant, amount) },
];

/**
 * How much dearer than a sold-out cheaper size an in-stock size may be and
 * still count as the regular one: 1.5 L of cola for 30 (133.50) stands in
 * for a sold-out 2 L (130.80) without a word, cans (298.80) don't.
 */
export const REGULAR_PRICE_TOLERANCE = 1.2;

/**
 * Whether a line is short is decided by this size, the one the recipe
 * expects: the cheapest in-stock size that
 * covers the amount, unless a sold-out size is more than
 * `REGULAR_PRICE_TOLERANCE` cheaper — then that one, so the shortage is
 * noticed and the line made up or offered around. For alcohol always the
 * default bottle, so a bigger group gets another bottle, not a bigger one.
 * Null with no size for sale.
 */
export function expectedSize(
  product: EngineProduct,
  amount: number,
): EngineVariant | null {
  if (product.variants.length === 0) return null;
  const sizes = bySize(product.variants);
  if (product.isAlcoholic) return defaultVariant(sizes);
  const ideal = cheapest(sizes.map((v) => single(v, amount)));
  const stocked = cheapest(
    sizes.filter((v) => v.inStock > 0).map((v) => single(v, amount)),
  );
  if (!ideal) return null;
  return stocked && costOf(stocked) <= costOf(ideal) * REGULAR_PRICE_TOLERANCE
    ? stocked[0].variant
    : ideal[0].variant;
}

/**
 * The regular size, as much of it as the amount needs and the stock has, and
 * what is left to make up (0 when it covers everything, else at least 0.01).
 */
export function takeRegular(product: EngineProduct, amount: number) {
  const regular = expectedSize(product, amount);
  if (!regular) return { regular, kept: [] as Part[], rest: amount };
  const packages = Math.min(packagesFor(regular, amount), regular.inStock);
  const kept = packages > 0 ? [{ variant: regular, packages }] : [];
  const rest = Math.max(toHundredths(amount - packages * packSize(regular)), 0);
  return { regular, kept, rest };
}

/** All the stock of the given sizes, and what it leaves of the amount. */
export function takeAll(sizes: EngineVariant[], amount: number) {
  const parts = bySize(sizes)
    .filter((v) => v.inStock > 0)
    .map((variant) => ({ variant, packages: variant.inStock }));
  const rest = Math.max(toHundredths(amount - contentOf(parts) / 100), 0);
  return { parts, rest };
}

/**
 * The cheapest way the stock covers the amount, one size or a mix of sizes —
 * one six-pack and a bottle may beat two six-packs. Null when even all of
 * it is not enough.
 */
export function cheapestMix(
  sizes: EngineVariant[],
  amount: number,
): Part[] | null {
  const need = inHundredths(amount);
  const all = sizes.reduce((sum, v) => sum + v.inStock * sizeOf(v), 0);
  if (all < need) return null;

  let best: Part[] | null = null;
  const visit = (index: number, left: number, parts: Part[]) => {
    if (best && costOf(parts) > costOf(best)) return;
    if (left <= 0) {
      if (!best || byPrice(parts, best) < 0) best = parts;
      return;
    }
    const variant = sizes[index];
    if (!variant) return;
    const most = Math.min(variant.inStock, Math.ceil(left / sizeOf(variant)));
    for (let packages = most; packages >= 0; packages--) {
      const next = packages > 0 ? [...parts, { variant, packages }] : parts;
      visit(index + 1, left - packages * sizeOf(variant), next);
    }
  };
  visit(0, need, []);
  return best;
}

/**
 * The cheapest way the stock covers the amount: the regular size, else
 * another single size, else a mix of sizes. Null when even all of it is
 * not enough.
 */
export function packFromStock(
  product: EngineProduct,
  amount: number,
): Part[] | null {
  const regular = expectedSize(product, amount);
  if (!regular) return null;
  const preferred = single(regular, amount);
  if (coveredByStock(preferred)) return preferred;

  const sizes = bySize(product.variants);
  const singles = sizes.map((v) => single(v, amount)).filter(coveredByStock);
  return cheapest(singles) ?? cheapestMix(sizes, amount);
}
