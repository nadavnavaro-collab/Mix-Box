import { BoxGroup } from '@mixbox/contracts';
import { boxPrice, isFullBox } from './box-discount';

/** ₪ → agorot, so the mission's examples read as written. */
const ils = (shekels: number) => Math.round(shekels * 100);
const FULL = { full: true };

describe('boxPrice', () => {
  it.each([
    [150, 10, 135],
    [199.99, 10, 179.99],
    [350, 12, 308],
    [400, 12, 352],
    [450, 15, 382.5],
  ])('a %s ₪ box gets %s%% off: %s ₪', (regular, percent, final) => {
    expect(boxPrice(ils(regular), FULL)).toMatchObject({
      percent,
      finalPrice: ils(final),
      discount: ils(regular) - ils(final),
    });
  });

  it.each([
    [200, 179.99],
    [204.52, 179.99],
    [204.53, 179.99],
    [400.01, 352],
    [414.11, 352],
    [414.12, 352],
  ])('never lets a bigger box cost less: %s ₪ → %s ₪', (regular, final) => {
    expect(boxPrice(ils(regular), FULL).finalPrice).toBe(ils(final));
  });

  it('marks the floor range and keeps showing the tier percentage', () => {
    expect(boxPrice(ils(200), FULL)).toMatchObject({
      percent: 12,
      floorApplies: true,
    });
    expect(boxPrice(ils(204.53), FULL)).toMatchObject({
      percent: 12,
      floorApplies: false,
    });
    expect(boxPrice(ils(400.01), FULL)).toMatchObject({
      percent: 15,
      floorApplies: true,
    });
    expect(boxPrice(ils(414.12), FULL)).toMatchObject({
      percent: 15,
      floorApplies: false,
    });
  });

  it('never lowers the price when the box grows by one agora', () => {
    let previous = 0;
    for (let regular = ils(150); regular <= ils(500); regular++) {
      const { finalPrice } = boxPrice(regular, FULL);
      expect(finalPrice).toBeGreaterThanOrEqual(previous);
      previous = finalPrice;
    }
  });

  it('rounds the discount to the agora', () => {
    // 12% of 333.33 is 39.9996
    expect(boxPrice(ils(333.33), FULL).discount).toBe(ils(40));
  });

  it('rounds a half agora up at 15% too', () => {
    // 15% of 450.10 is 67.515
    expect(boxPrice(ils(450.1), FULL)).toMatchObject({
      discount: ils(67.52),
      finalPrice: ils(382.58),
    });
  });

  it('rounds a half agora up', () => {
    // 10% of 150.05 is 15.005
    expect(boxPrice(ils(150.05), FULL)).toMatchObject({
      discount: ils(15.01),
      finalPrice: ils(135.04),
    });
  });

  it.each([-1, 12.5, NaN])('refuses %s, which is not whole agorot', (total) => {
    expect(() => boxPrice(total, FULL)).toThrow(RangeError);
  });

  it('says how much to add for the next discount in full', () => {
    expect(boxPrice(ils(365), FULL).next).toEqual({
      percent: 15,
      add: ils(49.12),
    });
    expect(boxPrice(ils(150), FULL).next).toEqual({
      percent: 12,
      add: ils(54.53),
    });
    expect(boxPrice(ils(200), FULL).next).toEqual({
      percent: 12,
      add: ils(4.53),
    });
    expect(boxPrice(ils(400.01), FULL).next).toEqual({
      percent: 15,
      add: ils(14.11),
    });
  });

  it('has no next step once the top discount applies in full', () => {
    expect(boxPrice(ils(414.12), FULL).next).toBeNull();
  });

  it('gives no discount to a box that is not full', () => {
    expect(boxPrice(ils(350), { full: false })).toEqual({
      regularTotal: ils(350),
      percent: 0,
      discount: 0,
      finalPrice: ils(350),
      floorApplies: false,
      next: null,
    });
  });
});

describe('isFullBox', () => {
  const all = Object.values(BoxGroup);

  it('is full with an item from each of the four core groups', () => {
    expect(isFullBox(all)).toBe(true);
  });

  it('is not full when a core group is missing', () => {
    expect(isFullBox(all.filter((g) => g !== BoxGroup.GAMES))).toBe(false);
  });

  it('stays full when every essential of the recipe is unavailable', () => {
    const noEssentials = all.filter((g) => g !== BoxGroup.ESSENTIALS);
    expect(isFullBox(noEssentials)).toBe(false);
    expect(isFullBox(noEssentials, { essentialsUnavailable: true })).toBe(true);
  });
});
