import { BoxQuantityType } from '@mixbox/contracts';
import type { EngineRule } from './types';

/**
 * Amounts carry two decimals. Working in whole hundredths stops 116.66 × 6
 * landing on 699.9600000001, and 70.7 ÷ 10.1 on 7.000000000000001.
 */
export const inHundredths = (value: number) => Math.round(value * 100);
export const toHundredths = (value: number) => inHundredths(value) / 100;

const AMOUNT_BY_TYPE: Record<
  BoxQuantityType,
  (rule: EngineRule, participants: number) => number
> = {
  [BoxQuantityType.PER_PERSON]: (rule, participants) =>
    rule.amount * participants,
  [BoxQuantityType.PER_GROUP]: (rule, participants) => {
    if (!rule.groupSize)
      throw new Error('A PER_GROUP box rule needs a groupSize');
    return Math.ceil(participants / rule.groupSize) * rule.amount;
  },
  [BoxQuantityType.FIXED]: (rule) => rule.amount,
};

/**
 * How much of the product a line needs for the group, in its contentUnit,
 * never above the per-person maximum. Rounding to whole packages comes later
 * and may go above it.
 */
export function requiredAmount(rule: EngineRule, participants: number): number {
  const amount = AMOUNT_BY_TYPE[rule.quantityType](rule, participants);
  const cap =
    rule.maxPerPerson === null ? Infinity : rule.maxPerPerson * participants;
  return toHundredths(Math.min(amount, cap));
}
