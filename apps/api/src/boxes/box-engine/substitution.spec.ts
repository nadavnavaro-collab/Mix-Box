import { ContentUnit } from '@mixbox/contracts';
import { product, size } from './engine.fixtures';
import { substituteCandidates } from './substitution';

const cola = product(1, 'קולה', [size(1500)], {
  subcategoryId: 1,
  categoryId: 1,
});
const lemonade = product(2, 'לימונדה', [size(1500)], {
  subcategoryId: 1,
  categoryId: 1,
});
const water = product(3, 'מים', [size(500)], {
  subcategoryId: 2,
  categoryId: 1,
});
const beer = product(4, 'בירה', [size(330)], {
  subcategoryId: 3,
  categoryId: 2,
  isAlcoholic: true,
});
const wine = product(5, 'יין', [size(750)], {
  subcategoryId: 4,
  categoryId: 2,
  isAlcoholic: true,
});
const syrup = product(6, 'סירופ', [size(1)], {
  subcategoryId: 1,
  categoryId: 1,
  contentUnit: ContentUnit.PIECE,
});
const none = new Set<number>();

describe('substituteCandidates', () => {
  it('lists the same subcategory before the rest of the category, once each', () => {
    expect(
      substituteCandidates(cola, [water, lemonade, cola], {
        adult: true,
        used: new Set([cola.id]),
      }),
    ).toEqual([[lemonade], [water]]);
  });

  it('skips products the box already uses', () => {
    expect(
      substituteCandidates(cola, [lemonade, water], {
        adult: true,
        used: new Set([lemonade.id]),
      }).flat(),
    ).toEqual([water]);
  });

  it('keeps the same unit, since the amount is in it', () => {
    expect(
      substituteCandidates(cola, [syrup, water], {
        adult: true,
        used: none,
      }).flat(),
    ).toEqual([water]);
  });

  it('never replaces a soft drink with alcohol, or alcohol with a soft drink', () => {
    expect(
      substituteCandidates(cola, [beer], { adult: true, used: none }).flat(),
    ).toEqual([]);
    expect(
      substituteCandidates(beer, [cola, wine], {
        adult: true,
        used: none,
      }).flat(),
    ).toEqual([wine]);
  });

  it('never offers an adult-themed product', () => {
    const drinkingGame = { ...lemonade, id: 7, isAdultThemed: true };
    expect(
      substituteCandidates(cola, [drinkingGame, water], {
        adult: true,
        used: none,
      }).flat(),
    ).toEqual([water]);
  });

  it('offers no alcohol to a viewer without a declaration', () => {
    expect(
      substituteCandidates(beer, [wine], { adult: false, used: none }).flat(),
    ).toEqual([]);
  });
});
