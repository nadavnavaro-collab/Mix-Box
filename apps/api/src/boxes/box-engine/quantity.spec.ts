import { BoxQuantityType } from '@mixbox/contracts';
import { perPerson } from './engine.fixtures';
import { requiredAmount } from './quantity';

describe('requiredAmount', () => {
  it('multiplies a per-person amount by the participants', () => {
    expect(requiredAmount(perPerson(1, 750), 6)).toBe(4500);
  });

  it('gives one amount for every group of N, at least one', () => {
    const rule = perPerson(1, 1, {
      quantityType: BoxQuantityType.PER_GROUP,
      groupSize: 8,
    });
    expect([2, 8, 9, 16, 17].map((n) => requiredAmount(rule, n))).toEqual([
      1, 1, 2, 2, 3,
    ]);
  });

  it('keeps a fixed amount for any group', () => {
    const rule = perPerson(1, 1, { quantityType: BoxQuantityType.FIXED });
    expect([2, 6, 40].map((n) => requiredAmount(rule, n))).toEqual([1, 1, 1]);
  });

  it('rounds to hundredths, so 116.66 ml for 6 stays under one 700 ml bottle', () => {
    expect(requiredAmount(perPerson(1, 116.66), 6)).toBe(699.96);
  });

  it('never goes above the per-person maximum', () => {
    const rule = perPerson(1, 800, { maxPerPerson: 660 });
    expect(requiredAmount(rule, 3)).toBe(1980);
  });

  it('fails on a per-group rule without a group size', () => {
    const rule = perPerson(1, 1, { quantityType: BoxQuantityType.PER_GROUP });
    expect(() => requiredAmount(rule, 6)).toThrow(
      'A PER_GROUP box rule needs a groupSize',
    );
  });

  it('leaves an amount under the maximum as it is', () => {
    const rule = perPerson(1, 495, { maxPerPerson: 660 });
    expect(requiredAmount(rule, 3)).toBe(1485);
  });
});
