import { BoxGroup } from '@mixbox/contracts';
import type { PackedBox, PackedLine, PackNotice } from './box-engine';
import { isPackedBoxFull, priceBox, pricingOf } from './box-pricing';

/** A line with one item (or none) of the group; only the group and items count here. */
const line = (group: BoxGroup, filled = true): PackedLine =>
  ({
    group,
    items: filled ? [{}] : [],
    lineTotal: 0,
    notices: [],
    options: [],
  }) as unknown as PackedLine;

const ALL = Object.values(BoxGroup).map((group) => line(group));
const without = (group: BoxGroup) => ALL.filter((l) => l.group !== group);
const box = (
  regularTotal: number,
  lines: PackedLine[],
  { essentialsUnavailable = false, notices = [] as PackNotice[] } = {},
): PackedBox => ({ lines, notices, regularTotal, essentialsUnavailable });
const soldOut = (productName: string): PackNotice => ({
  kind: 'OUT_OF_STOCK',
  productName,
});

describe('priceBox', () => {
  it('a full box under 200 ₪ gets 10%: 150 ₪ → 135 ₪, and what 12% needs', () => {
    expect(priceBox(box(15000, ALL))).toEqual({
      percent: 10,
      discount: 1500,
      finalPrice: 13500,
      floorApplies: false,
      next: { percent: 12, add: 5453 },
    });
  });

  it('a full box of 350 ₪ gets 12%: 308 ₪, and what 15% needs', () => {
    expect(priceBox(box(35000, ALL))).toEqual({
      percent: 12,
      discount: 4200,
      finalPrice: 30800,
      floorApplies: false,
      next: { percent: 15, add: 6412 },
    });
  });

  it('just above 400 ₪ the price floor keeps it from costing less than 400 ₪ at 12%', () => {
    expect(priceBox(box(40001, ALL))).toMatchObject({
      percent: 15,
      finalPrice: 35200,
      floorApplies: true,
    });
  });

  it('gives no discount when a core group is missing', () => {
    expect(priceBox(box(35000, without(BoxGroup.GAMES)))).toEqual({
      percent: 0,
      discount: 0,
      finalPrice: 35000,
      floorApplies: false,
      next: null,
    });
  });

  it('a group whose lines came out empty counts as missing', () => {
    const emptyGame = ALL.map((l) =>
      l.group === BoxGroup.GAMES ? line(BoxGroup.GAMES, false) : l,
    );
    expect(priceBox(box(35000, emptyGame)).percent).toBe(0);
  });

  it('keeps the discount when the engine says every essential is sold out', () => {
    const noEssentials = without(BoxGroup.ESSENTIALS);
    expect(priceBox(box(35000, noEssentials)).percent).toBe(0);
    expect(
      priceBox(box(35000, noEssentials, { essentialsUnavailable: true })),
    ).toMatchObject({ percent: 12, finalPrice: 30800 });
  });

  it('reads the fact from the engine, not from its notices', () => {
    // an OUT_OF_STOCK notice alone does not excuse the missing essentials
    expect(
      priceBox(
        box(35000, without(BoxGroup.ESSENTIALS), {
          notices: [soldOut('קרח'), soldOut('כוסות')],
        }),
      ).percent,
    ).toBe(0);
  });

  it('a missing game is not excused by sold-out essentials', () => {
    expect(
      priceBox(
        box(35000, without(BoxGroup.GAMES), { essentialsUnavailable: true }),
      ).percent,
    ).toBe(0);
  });
});

describe('isPackedBoxFull', () => {
  it('is what refreshBoxPrices stores: full with every group, or with the essentials excused', () => {
    expect(isPackedBoxFull(box(35000, ALL))).toBe(true);
    expect(isPackedBoxFull(box(35000, without(BoxGroup.ESSENTIALS)))).toBe(
      false,
    );
    expect(
      isPackedBoxFull(
        box(35000, without(BoxGroup.ESSENTIALS), {
          essentialsUnavailable: true,
        }),
      ),
    ).toBe(true);
  });
});

describe('pricingOf', () => {
  it('prices a stored regular total by the policy in libs/pricing, at read time', () => {
    expect(pricingOf(35000, true)).toEqual({
      percent: 12,
      discount: 4200,
      finalPrice: 30800,
      floorApplies: false,
      next: { percent: 15, add: 6412 },
    });
    expect(pricingOf(35000, false)).toMatchObject({
      percent: 0,
      finalPrice: 35000,
    });
  });
});
