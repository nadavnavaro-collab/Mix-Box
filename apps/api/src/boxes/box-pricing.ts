import type { BoxPricing } from '@mixbox/contracts';
import { boxPrice, isFullBox } from '@mixbox/pricing';
import type { PackedBox } from './box-engine';

/**
 * A packed box is full with an item from each core group; the essentials
 * are excused when the engine found every essential of the recipe out of
 * stock (`PackedBox.essentialsUnavailable`).
 */
export function isPackedBoxFull(packed: PackedBox): boolean {
  const groups = packed.lines
    .filter((line) => line.items.length > 0)
    .map((line) => line.group);
  return isFullBox(groups, {
    essentialsUnavailable: packed.essentialsUnavailable,
  });
}

/**
 * The box discount on a regular total, by the policy in `libs/pricing`.
 * Applied on read, so the stored facts never go stale when the tiers change.
 */
export function pricingOf(regularTotal: number, full: boolean): BoxPricing {
  const { percent, discount, finalPrice, floorApplies, next } = boxPrice(
    regularTotal,
    { full },
  );
  return { percent, discount, finalPrice, floorApplies, next };
}

/** The box discount on what the engine packed. */
export const priceBox = (packed: PackedBox): BoxPricing =>
  pricingOf(packed.regularTotal, isPackedBoxFull(packed));
