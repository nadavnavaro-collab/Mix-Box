import type { BoxLine, BoxOption } from '@mixbox/contracts';
import { describe, expect, it } from 'vitest';
import { boxItem } from '../../testing/box-fixtures';
import { cola, tonic, variant } from '../../testing/catalog-fixtures';
import {
  isEdited,
  itemsByGroup,
  notInBox,
  optionSwap,
  sameKindFirst,
  stockOf,
} from './editor-view';
import type { EditedLines } from './reducer';

const colaItem = boxItem({ productName: 'קולה' });
const sodaItem = boxItem({
  productId: 2,
  productName: 'סודה',
  variant: variant({ id: 2, price: 590 }),
});
const bambaItem = boxItem({
  productId: 4,
  productName: 'במבה',
  group: 'SNACKS',
  variant: variant({ id: 4, price: 990 }),
});

const lines: EditedLines = [
  { variantId: 1, packages: 3 },
  { variantId: 2, packages: 1 },
  { variantId: 4, packages: 2 },
];

describe('isEdited', () => {
  it('is false for the packed box and true after any change', () => {
    expect(isEdited(lines, [...lines])).toBe(false);
    expect(isEdited(lines.slice(1), lines)).toBe(true);
    expect(
      isEdited([{ ...lines[0], packages: 4 }, ...lines.slice(1)], lines),
    ).toBe(true);
  });
});

describe('optionSwap', () => {
  // covers shared-box-editor AC2, AC4: an added line carries its size's stock
  // covers option-replaces-rest: the option replaces what follows `kept`
  it("keeps the line's own stock and swaps the rest for the option", () => {
    const line = { items: [colaItem, sodaItem], kept: 1 } as BoxLine;
    const lemonade = boxItem({
      productId: 8,
      productName: 'לימונדה',
      variant: variant({ id: 8, inStock: 6 }),
      packages: 2,
    });
    const option: BoxOption = {
      productName: 'לימונדה',
      items: [lemonade],
      total: 1780,
    };
    expect(optionSwap(line, option, lines)).toEqual({
      type: 'swap',
      remove: [2],
      // one item for one: the shopper's soda packages (1), not the engine's 2
      add: [{ variantId: 8, packages: 1, inStock: 6 }],
    });
  });

  // covers option-replaces-rest: bachelor party, sparkling wine sold out —
  // white wine stands in; the rosé option replaces it, same quantity
  it('replaces every item when none of the recipe product was left', () => {
    const white = boxItem({
      productId: 21,
      productName: 'יין לבן',
      variant: variant({ id: 21, inStock: 9 }),
    });
    const rose = boxItem({
      productId: 22,
      productName: 'יין רוזה',
      variant: variant({ id: 22, inStock: 4 }),
    });
    const line = { items: [white], kept: 0 } as BoxLine;
    const option: BoxOption = {
      productName: 'יין רוזה',
      items: [rose],
      total: rose.total,
    };
    expect(optionSwap(line, option, [{ variantId: 21, packages: 1 }])).toEqual({
      type: 'swap',
      remove: [21],
      add: [{ variantId: 22, packages: 1, inStock: 4 }],
    });
  });

  it('keeps several own items and swaps only what follows them', () => {
    const line = { items: [colaItem, sodaItem, bambaItem], kept: 2 } as BoxLine;
    const option: BoxOption = { productName: 'סודה', items: [], total: 0 };
    expect(optionSwap(line, option, lines)).toMatchObject({ remove: [4] });
  });

  // covers option-keeps-quantity: one substitute for another keeps the
  // shopper's edited packages (white wine raised to 3 → rosé ×3); the
  // reducer caps them at the option's stock
  describe('one item for one', () => {
    const white = boxItem({
      productId: 21,
      productName: 'יין לבן',
      variant: variant({ id: 21, inStock: 9 }),
    });
    const rose = boxItem({
      productId: 22,
      productName: 'יין רוזה',
      variant: variant({ id: 22, inStock: 2 }),
    });
    const red = boxItem({
      productId: 20,
      productName: 'יין אדום',
      variant: variant({ id: 20, inStock: 5 }),
    });
    const line = { items: [white], kept: 0 } as BoxLine;
    const roseOption: BoxOption = {
      productName: 'יין רוזה',
      items: [rose],
      total: rose.total,
    };

    it("takes the removed item's edited packages, not the engine's", () => {
      expect(
        optionSwap(line, roseOption, [
          { variantId: 1, packages: 4 },
          { variantId: 21, packages: 3 },
        ]),
      ).toEqual({
        type: 'swap',
        remove: [21],
        add: [{ variantId: 22, packages: 3, inStock: 2 }],
      });
    });

    it("falls back to the engine's packages when the shopper removed the item", () => {
      expect(
        optionSwap(line, roseOption, [{ variantId: 1, packages: 4 }]),
      ).toMatchObject({ add: [{ variantId: 22, packages: 1 }] });
    });

    it("keeps the engine's packages when several items were made up", () => {
      const twoMadeUp = { items: [white, red], kept: 0 } as BoxLine;
      expect(
        optionSwap(twoMadeUp, roseOption, [
          { variantId: 21, packages: 3 },
          { variantId: 20, packages: 2 },
        ]),
      ).toMatchObject({
        remove: [21, 20],
        add: [{ variantId: 22, packages: 1 }],
      });
    });

    it("keeps the engine's packages for an option of several items", () => {
      const both: BoxOption = {
        productName: 'יין רוזה',
        items: [rose, { ...red, packages: 2 }],
        total: 0,
      };
      expect(
        optionSwap(line, both, [{ variantId: 21, packages: 3 }]),
      ).toMatchObject({
        add: [
          { variantId: 22, packages: 1 },
          { variantId: 20, packages: 2 },
        ],
      });
    });
  });
});

describe('stockOf', () => {
  // covers shared-box-editor AC2, AC6: a picked size's stock, from the list it was picked in
  it("finds the picked size's stock among the products' sizes", () => {
    expect(stockOf([tonic, cola], 3)).toBe(2);
    expect(stockOf([tonic, cola], 2)).toBe(0);
  });

  it('is none for a size not in the list, so the pick is refused', () => {
    expect(stockOf([cola], 999)).toBe(0);
    expect(stockOf([], 1)).toBe(0);
  });
});

describe('notInBox', () => {
  it('leaves out what is in the box and what is sold out', () => {
    const soldOut = { ...tonic, id: 3, isInStock: false };
    expect(notInBox([cola, tonic, soldOut], [colaItem])).toEqual([tonic]);
  });
});

describe('sameKindFirst', () => {
  it('lists the same subcategory first, then the rest of the category, each in catalog order', () => {
    const water = {
      ...cola,
      id: 10,
      subcategory: { ...cola.subcategory, urlName: 'water' },
    };
    const sparkling = {
      ...cola,
      id: 11,
      subcategory: { ...cola.subcategory, urlName: 'water' },
    };
    const juice = {
      ...tonic,
      id: 12,
      subcategory: { ...tonic.subcategory, urlName: 'juices' },
    };
    expect(
      sameKindFirst([juice, water, tonic, sparkling], 'water').map((p) => p.id),
    ).toEqual([10, 11, 12, tonic.id]);
  });
});

describe('itemsByGroup', () => {
  it("groups the edited lines by each item's own group, with their packages and line total", () => {
    const groups = itemsByGroup(
      [{ variantId: 1, packages: 5 }, lines[2]],
      [],
      [colaItem, sodaItem, bambaItem],
    );
    expect(groups.DRINKS).toEqual([{ ...colaItem, packages: 5, total: 4450 }]);
    expect(groups.SNACKS).toEqual([{ ...bambaItem, packages: 2, total: 1980 }]);
    expect(groups.GAMES).toEqual([]);
  });

  it('waits for the quote to show a size it has not priced yet', () => {
    expect(
      Object.values(
        itemsByGroup([{ variantId: 77, packages: 1 }], [], []),
      ).flat(),
    ).toEqual([]);
  });
});
