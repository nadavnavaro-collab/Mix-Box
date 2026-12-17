import { describe, expect, it } from 'vitest';
import type { BoxItem, BoxLine } from '@mixbox/contracts';
import { boxItem, preGameFor } from '../testing/box-fixtures';
import { variant } from '../testing/catalog-fixtures';
import { groupLines, linesOf, parseParticipants } from './box-lines';

describe('parseParticipants', () => {
  it('takes a whole count from 2 up', () => {
    expect(parseParticipants('2')).toBe(2);
    expect(parseParticipants('30')).toBe(30);
  });

  it.each([undefined, '', '1', '2.5', 'abc', '-4'])(
    'opens %p at the default 6, as the API would refuse it',
    (value) => expect(parseParticipants(value)).toBe(6),
  );
});

describe('groupLines', () => {
  it('lists the four groups in order, keeping an empty one', () => {
    const groups = groupLines(preGameFor(7));
    expect(groups.map((g) => [g.group, g.lines.length])).toEqual([
      ['DRINKS', 2],
      ['SNACKS', 1],
      ['GAMES', 0],
      ['ESSENTIALS', 0],
    ]);
  });
});

describe('linesOf', () => {
  const item = (variantId: number, packages: number) =>
    boxItem({
      productName: `מוצר ${variantId}`,
      variant: variant({ id: variantId }),
      packages,
    });
  const line = (group: BoxLine['group'], items: BoxItem[]): BoxLine => ({
    group,
    items,
    kept: 1,
    lineTotal: 0,
    notices: [],
    options: [],
  });

  it('starts from every packed item, as it was packed', () => {
    const packed = {
      lines: [
        line('DRINKS', [item(1, 3), item(2, 2)]),
        line('SNACKS', [item(4, 2)]),
      ],
    };
    expect(linesOf(packed)).toEqual([
      { variantId: 1, packages: 3 },
      { variantId: 2, packages: 2 },
      { variantId: 4, packages: 2 },
    ]);
  });

  it('adds up a size that two lines packed', () => {
    const packed = {
      lines: [line('DRINKS', [item(1, 3)]), line('DRINKS', [item(1, 2)])],
    };
    expect(linesOf(packed)).toEqual([{ variantId: 1, packages: 5 }]);
  });
});
