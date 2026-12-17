import type { BoxDetail, BoxItem } from '@mixbox/contracts';
import { describe, expect, it } from 'vitest';
import { variant } from '../../testing/catalog-fixtures';
import {
  type BoxEditorAction,
  boxEditorReducer,
  type EditedLines,
  type EditorState,
  editorStateOf,
  lastOfGroup,
  stockOf,
  withinStock,
} from './reducer';

const item = (
  variantId: number,
  packages: number,
  group: BoxItem['group'],
): BoxItem => ({
  productId: variantId,
  productUrlName: `product-${variantId}`,
  productName: `מוצר ${variantId}`,
  group,
  variant: variant({ id: variantId }),
  image: null,
  packages,
  total: packages * 890,
  content: { amount: 1500, unit: 'ML' },
});

const cola = { variantId: 1, packages: 3 };
const soda = { variantId: 2, packages: 2 };
const bamba = { variantId: 4, packages: 2 };
const cards = { variantId: 7, packages: 1 };
const box: EditedLines = [cola, soda, bamba, cards];

/** The editor with these lines and the stock it knows (none by default). */
const at = (
  lines: EditedLines,
  stock: ReadonlyMap<number, number> = new Map(),
): EditorState => ({ lines, stock });

/** The lines after one edit of `box` (or of `from`). */
const edit = (action: BoxEditorAction, from: EditorState = at(box)) =>
  boxEditorReducer(from, action).lines;

describe('boxEditorReducer', () => {
  it('setPackages changes one line', () => {
    expect(edit({ type: 'setPackages', variantId: 1, packages: 5 })).toEqual([
      { ...cola, packages: 5 },
      soda,
      bamba,
      cards,
    ]);
  });

  it.each([0, -1, 1.5, Number.NaN])(
    'setPackages ignores %s (removing asks first)',
    (packages) => {
      expect(edit({ type: 'setPackages', variantId: 1, packages })).toBe(box);
    },
  );

  it('changeSize swaps the size in place and keeps the packages', () => {
    expect(
      edit({
        type: 'changeSize',
        variantId: 1,
        to: 3,
        inStock: 10,
      }),
    ).toEqual([{ variantId: 3, packages: 3 }, soda, bamba, cards]);
  });

  it('changeSize onto a size already in the box adds to it', () => {
    expect(
      edit({
        type: 'changeSize',
        variantId: 1,
        to: 2,
        inStock: 10,
      }),
    ).toEqual([{ ...soda, packages: 5 }, bamba, cards]);
  });

  it('replace puts one package of the other product where the line was', () => {
    expect(
      edit({
        type: 'replace',
        variantId: 2,
        to: 8,
        inStock: 10,
      }),
    ).toEqual([cola, { variantId: 8, packages: 1 }, bamba, cards]);
  });

  it('replace or changeSize of a line that is gone changes nothing', () => {
    expect(
      edit({
        type: 'replace',
        variantId: 99,
        to: 8,
        inStock: 10,
      }),
    ).toBe(box);
    expect(
      edit({
        type: 'changeSize',
        variantId: 99,
        to: 8,
        inStock: 10,
      }),
    ).toBe(box);
  });

  it('swap takes sizes out and puts the option lines in their place', () => {
    expect(
      edit({
        type: 'swap',
        remove: [2],
        add: [
          { variantId: 8, packages: 2, inStock: 10 },
          { variantId: 9, packages: 1, inStock: 10 },
        ],
      }),
    ).toEqual([
      cola,
      { variantId: 8, packages: 2 },
      { variantId: 9, packages: 1 },
      bamba,
      cards,
    ]);
  });

  it('swap refuses a line with no packages', () => {
    expect(
      edit({
        type: 'swap',
        remove: [2],
        add: [{ variantId: 8, packages: 0, inStock: 10 }],
      }),
    ).toBe(box);
  });

  it('remove takes the line out', () => {
    expect(edit({ type: 'remove', variantId: 4 })).toEqual([cola, soda, cards]);
  });

  it('add puts in one package of a new size', () => {
    expect(edit({ type: 'add', variantId: 11, inStock: 10 })).toEqual([
      ...box,
      { variantId: 11, packages: 1 },
    ]);
  });

  it('add of a size already in the box is one more package', () => {
    expect(edit({ type: 'add', variantId: 4, inStock: 10 })).toEqual([
      cola,
      soda,
      { ...bamba, packages: 3 },
      cards,
    ]);
  });

  it('reset restores the packed box', () => {
    const edited = boxEditorReducer(at(box), { type: 'remove', variantId: 1 });
    expect(boxEditorReducer(edited, { type: 'reset', lines: box }).lines).toBe(
      box,
    );
  });
});

// covers shared-box-editor AC2, AC4, AC6 — bug: an edit sent more packages
// than a size's stock and the quote answered 400 ("only 6 of size 22 in stock")
describe("boxEditorReducer never goes past a size's stock", () => {
  it('changeSize to a size with less stock keeps only what there is', () => {
    expect(
      edit({
        type: 'changeSize',
        variantId: 1,
        to: 3,
        inStock: 2,
      }),
    ).toEqual([{ variantId: 3, packages: 2 }, soda, bamba, cards]);
  });

  it('changeSize onto a size already in the box stops at its stock', () => {
    expect(
      edit({
        type: 'changeSize',
        variantId: 1,
        to: 2,
        inStock: 4,
      }),
    ).toEqual([{ ...soda, packages: 4 }, bamba, cards]);
  });

  it('changeSize to a sold-out size changes nothing', () => {
    expect(
      edit({
        type: 'changeSize',
        variantId: 1,
        to: 3,
        inStock: 0,
      }),
    ).toBe(box);
  });

  it('add of a size already at its stock changes nothing', () => {
    expect(edit({ type: 'add', variantId: 4, inStock: 2 })).toBe(box);
  });

  it('add of a sold-out size changes nothing', () => {
    expect(edit({ type: 'add', variantId: 11, inStock: 0 })).toBe(box);
  });

  it('replace onto a size already at its stock keeps its stock', () => {
    expect(
      edit({
        type: 'replace',
        variantId: 2,
        to: 4,
        inStock: 2,
      }),
    ).toEqual([cola, { ...bamba, packages: 2 }, cards]);
  });

  it('swap merging an option into a line already there stops at its stock', () => {
    // The wine line: an option of rosé while rosé (stock 6) is in the box
    const wine: EditedLines = [
      { variantId: 21, packages: 2 },
      { variantId: 22, packages: 4 },
      bamba,
    ];
    expect(
      edit(
        {
          type: 'swap',
          remove: [21],
          add: [{ variantId: 22, packages: 4, inStock: 6 }],
        },
        at(wine),
      ),
    ).toEqual([{ variantId: 22, packages: 6 }, bamba]);
  });

  it('swap keeps an option to its stock when the stock fell since', () => {
    expect(
      edit({
        type: 'swap',
        remove: [2],
        add: [{ variantId: 8, packages: 5, inStock: 3 }],
      }),
    ).toEqual([cola, { variantId: 8, packages: 3 }, bamba, cards]);
  });

  it('swap refuses an option with a sold-out size', () => {
    expect(
      edit({
        type: 'swap',
        remove: [2],
        add: [
          { variantId: 8, packages: 1, inStock: 4 },
          { variantId: 9, packages: 1, inStock: 0 },
        ],
      }),
    ).toBe(box);
  });
});

describe('withinStock', () => {
  const stock = (rose: number) =>
    new Map([
      [21, 9],
      [22, rose],
    ]);

  it('brings a line down to the stock its size has now', () => {
    expect(
      withinStock([{ variantId: 22, packages: 8 }, cards], stock(6)),
    ).toEqual([{ variantId: 22, packages: 6 }, cards]);
  });

  it('drops a size that sold out', () => {
    expect(
      withinStock([{ variantId: 22, packages: 8 }, cards], stock(0)),
    ).toEqual([cards]);
  });

  it('leaves a size with unknown stock as it is (the quote checks it)', () => {
    const lines = [{ variantId: 99, packages: 40 }];
    expect(withinStock(lines, stock(6))).toBe(lines);
  });

  it('returns the same lines when all are within stock', () => {
    const lines = [{ variantId: 22, packages: 6 }, cards];
    expect(withinStock(lines, stock(6))).toBe(lines);
  });
});

describe('stockOf / editorStateOf', () => {
  const wine = (id: number, inStock: number): BoxItem => ({
    ...item(id, 2, 'DRINKS'),
    variant: variant({ id, inStock }),
    sizes: [variant({ id: 21, inStock: 9 }), variant({ id: 23, inStock: 1 })],
  });
  // The rosé (22) is in the box only as an offered option of the wine line
  const packed = {
    lines: [
      {
        group: 'DRINKS',
        items: [wine(21, 9)],
        options: [{ items: [wine(22, 6)] }],
      },
    ],
  } as unknown as BoxDetail;

  it('knows the stock of every packed item, its sizes and its options', () => {
    expect(stockOf(packed)).toEqual(
      new Map([
        [21, 9],
        [23, 1],
        [22, 6],
      ]),
    );
  });

  it('starts from the packed box, within that stock', () => {
    expect(editorStateOf(packed)).toEqual({
      stock: stockOf(packed),
      lines: [{ variantId: 21, packages: 2 }],
    });
  });

  it('starts from given lines through the same rule', () => {
    expect(
      editorStateOf(packed, [
        { variantId: 22, packages: 8 },
        { variantId: 23, packages: 3 },
      ]).lines,
    ).toEqual([
      { variantId: 22, packages: 6 },
      { variantId: 23, packages: 1 },
    ]);
  });
});

// covers shared-box-editor AC2 — review on PR #53: "lines never exceed stock"
// is one rule at the reducer's output, so no action, present or future, can
// skip it. The Record forces a sample for every action type.
describe('boxEditorReducer keeps every action within the stock it knows', () => {
  const stock = new Map([
    [1, 3],
    [2, 2],
    [3, 1],
    [4, 2],
    [7, 1],
    [8, 1],
  ]);
  const start = at(box, stock);
  const samples: Record<BoxEditorAction['type'], BoxEditorAction[]> = {
    setPackages: [{ type: 'setPackages', variantId: 1, packages: 50 }],
    changeSize: [
      { type: 'changeSize', variantId: 1, to: 3, inStock: 1 },
      { type: 'changeSize', variantId: 1, to: 2, inStock: 2 },
      { type: 'changeSize', variantId: 1, to: 12, inStock: 2 },
    ],
    replace: [{ type: 'replace', variantId: 2, to: 4, inStock: 2 }],
    swap: [
      {
        type: 'swap',
        remove: [1],
        add: [
          { variantId: 2, packages: 5, inStock: 2 },
          { variantId: 8, packages: 4, inStock: 1 },
        ],
      },
    ],
    remove: [{ type: 'remove', variantId: 4 }],
    add: [
      { type: 'add', variantId: 7, inStock: 1 },
      { type: 'add', variantId: 13, inStock: 1 },
    ],
    reset: [
      {
        type: 'reset',
        lines: [
          { variantId: 1, packages: 9 },
          { variantId: 3, packages: 9 },
        ],
      },
    ],
  };
  const cases = Object.values(samples)
    .flat()
    .map((action) => [action.type, action] as const);

  it.each(cases)('%s never leaves a line above its stock', (_type, action) => {
    const after = boxEditorReducer(start, action);
    for (const line of after.lines) {
      expect(line.packages).toBeGreaterThanOrEqual(1);
      expect(line.packages).toBeLessThanOrEqual(
        after.stock.get(line.variantId) ?? Infinity,
      );
    }
  });

  it('setPackages above the stock stops at it', () => {
    expect(
      edit({ type: 'setPackages', variantId: 1, packages: 50 }, start),
    ).toEqual([{ ...cola, packages: 3 }, soda, bamba, cards]);
  });

  it('a size an action brings in joins the stock the editor knows', () => {
    const after = boxEditorReducer(start, {
      type: 'add',
      variantId: 13,
      inStock: 1,
    });
    expect(after.stock.get(13)).toBe(1);
    expect(edit({ type: 'add', variantId: 13, inStock: 1 }, after)).toEqual(
      after.lines,
    );
  });

  it('an edit that changes nothing keeps the same state', () => {
    expect(
      boxEditorReducer(start, { type: 'add', variantId: 7, inStock: 1 }),
    ).toBe(start);
  });
});

describe('lastOfGroup', () => {
  const priced = [
    item(1, 3, 'DRINKS'),
    item(2, 2, 'DRINKS'),
    item(4, 2, 'SNACKS'),
    item(7, 1, 'GAMES'),
  ];

  it('is true for the only item of its group in the priced box', () => {
    expect(lastOfGroup(priced, 7)).toBe(true);
  });

  it('is false while another item fills the group', () => {
    expect(lastOfGroup(priced, 1)).toBe(false);
  });

  it('is false for an item that is not in the box', () => {
    expect(lastOfGroup(priced, 99)).toBe(false);
  });
});
