import { describe, expect, it } from 'vitest';
import { boxItem, preGameFor } from '../testing/box-fixtures';
import { boxHighlights } from './box-highlights';

describe('boxHighlights', () => {
  it('sums drinks in litres, snacks and ice in kilograms, and names the games', () => {
    const box = {
      lines: [
        {
          group: 'GAMES',
          items: [
            boxItem({
              productName: 'ערכת ביר פונג',
              group: 'GAMES',
              content: { amount: 1, unit: 'PIECE' },
            }),
          ],
        },
        {
          group: 'DRINKS',
          items: [
            boxItem({
              productName: 'קולה',
              content: { amount: 10500, unit: 'ML' },
            }),
          ],
        },
        {
          group: 'DRINKS',
          items: [
            boxItem({
              productName: 'מים',
              content: { amount: 9000, unit: 'ML' },
            }),
          ],
        },
        {
          group: 'SNACKS',
          items: [
            boxItem({
              productName: 'צ׳יפס',
              group: 'SNACKS',
              content: { amount: 800, unit: 'G' },
            }),
            boxItem({
              productName: 'בייגלה',
              group: 'SNACKS',
              content: { amount: 750, unit: 'G' },
            }),
          ],
        },
        {
          group: 'ESSENTIALS',
          items: [
            boxItem({
              productName: 'קרח',
              group: 'ESSENTIALS',
              content: { amount: 5000, unit: 'G' },
            }),
            boxItem({
              productName: 'קרח',
              group: 'ESSENTIALS',
              content: { amount: 2000, unit: 'G' },
            }),
          ],
        },
        {
          group: 'ESSENTIALS',
          items: [
            boxItem({
              productName: 'מפיות',
              group: 'ESSENTIALS',
              content: { amount: 50, unit: 'PIECE' },
            }),
          ],
        },
      ],
    } as Parameters<typeof boxHighlights>[0];
    expect(boxHighlights(box)).toEqual({
      games: ['ערכת ביר פונג'],
      drinksLitres: 19.5,
      snacksKg: 1.6,
      iceKg: 7,
    });
  });

  it('reads zero for what the box doesn’t have', () => {
    expect(boxHighlights({ lines: [] })).toEqual({
      games: [],
      drinksLitres: 0,
      snacksKg: 0,
      iceKg: 0,
    });
  });

  it('works on a whole packed box', () => {
    expect(boxHighlights(preGameFor(7)).drinksLitres).toBeGreaterThan(0);
  });
});
