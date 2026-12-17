import { BoxGroup, type BoxPricing } from '@mixbox/contracts';

/**
 * The box discount by regular total (agorot, catalog prices before
 * discount). A tier applies from `from` up to the next tier's `from` − 1.
 */
export const DISCOUNT_TIERS = [
  { percent: 10, from: 0 },
  { percent: 12, from: 20_000 },
  { percent: 15, from: 40_001 },
] as const;

export type DiscountPercent = (typeof DISCOUNT_TIERS)[number]['percent'];

export interface NextDiscount {
  percent: DiscountPercent;
  /** Agorot to add to the box to get it in full. */
  add: number;
}

/** All amounts in agorot. */
/**
 * The contract's `BoxPricing` plus the regular total, with the tier types
 * narrowed: one shape, so a field added to the contract can't miss this one.
 */
export interface BoxPrice extends BoxPricing {
  regularTotal: number;
  /** The tier shown to the shopper (never an in-between figure); 0 when not full. */
  percent: DiscountPercent | 0;
  next: NextDiscount | null;
}

/** The discount is rounded to the agora. */
const discounted = (regular: number, percent: number) =>
  regular - Math.round((regular * percent) / 100);

/** Tiers are in ascending order, so the last one reached applies. */
const tierIndexOf = (regular: number) =>
  DISCOUNT_TIERS.reduce(
    (found, tier, index) => (regular >= tier.from ? index : found),
    0,
  );

/**
 * Per tier, the lowest final price: the most expensive box of the tier below.
 * Without it, 400.01 ₪ at 15% (340.01) would cost less than 400 ₪ at 12% (352).
 */
const TIER_FLOORS = DISCOUNT_TIERS.reduce<number[]>((floors, tier, index) => {
  const below = DISCOUNT_TIERS[index - 1];
  return [
    ...floors,
    below
      ? Math.max(discounted(tier.from - 1, below.percent), floors[index - 1])
      : 0,
  ];
}, []);

/** Per tier, the first regular total where the full percentage beats the floor. */
const FULL_DISCOUNT_FROM = DISCOUNT_TIERS.map(({ percent, from }, index) => {
  let regular = from;
  while (discounted(regular, percent) < TIER_FLOORS[index]) regular++;
  return regular;
});

function nextDiscount(regular: number, tierIndex: number): NextDiscount | null {
  const target =
    regular < FULL_DISCOUNT_FROM[tierIndex] ? tierIndex : tierIndex + 1;
  if (target >= DISCOUNT_TIERS.length) return null;
  return {
    percent: DISCOUNT_TIERS[target].percent,
    add: FULL_DISCOUNT_FROM[target] - regular,
  };
}

/** Only a full box (see `isFullBox`) is discounted; the caller must say which. */
export function boxPrice(
  regularTotal: number,
  { full }: { full: boolean },
): BoxPrice {
  if (!Number.isSafeInteger(regularTotal) || regularTotal < 0) {
    throw new RangeError(
      `A box total is whole agorot, 0 or more; got ${regularTotal}`,
    );
  }
  if (!full) {
    return {
      regularTotal,
      percent: 0,
      discount: 0,
      finalPrice: regularTotal,
      floorApplies: false,
      next: null,
    };
  }
  const tierIndex = tierIndexOf(regularTotal);
  const { percent } = DISCOUNT_TIERS[tierIndex];
  const withFullPercent = discounted(regularTotal, percent);
  const finalPrice = Math.max(withFullPercent, TIER_FLOORS[tierIndex]);
  return {
    regularTotal,
    percent,
    discount: regularTotal - finalPrice,
    finalPrice,
    floorApplies: finalPrice > withFullPercent,
    next: nextDiscount(regularTotal, tierIndex),
  };
}

/**
 * A box is full — and discounted — with an item from each core group.
 * Essentials count as present when every essential the recipe calls for is
 * out of stock; the caller derives that from the engine's `OUT_OF_STOCK`
 * lines, so removing an in-stock essential still loses the discount.
 */
export function isFullBox(
  groups: Iterable<BoxGroup>,
  { essentialsUnavailable = false }: { essentialsUnavailable?: boolean } = {},
): boolean {
  const present = new Set(groups);
  if (essentialsUnavailable) present.add(BoxGroup.ESSENTIALS);
  return Object.values(BoxGroup).every((group) => present.has(group));
}
