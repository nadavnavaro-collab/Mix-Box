import type { BoxDetail, BoxItem } from '@mixbox/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { variant } from '../../testing/catalog-fixtures';
import type { EditedLines } from './reducer';
import {
  clearSavedEdit,
  readSavedEdit,
  restoredEdit,
  savedEditKey,
  writeSavedEdit,
} from './saved-edit';

const lines: EditedLines = [
  { variantId: 1, packages: 3 },
  { variantId: 7, packages: 1 },
];

const blocked = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
} as unknown as Storage;

describe('saved edit', () => {
  beforeEach(() => sessionStorage.clear());

  it('reads back what was written for the same box and count', () => {
    writeSavedEdit('pre-game', 6, lines);
    expect(readSavedEdit('pre-game', 6)).toEqual(lines);
  });

  it('keeps each participant count apart', () => {
    writeSavedEdit('pre-game', 6, lines);
    expect(readSavedEdit('pre-game', 8)).toBeNull();
    expect(readSavedEdit('chill', 6)).toBeNull();
  });

  // covers QA bug: each Build Your Box tab keeps its own edit
  it('keeps each scope apart, the default one under the original key', () => {
    writeSavedEdit('pre-game', 6, lines);
    expect(readSavedEdit('pre-game', 6, 'ai')).toBeNull();
    writeSavedEdit('pre-game', 6, [{ variantId: 1, packages: 1 }], 'ai');
    expect(readSavedEdit('pre-game', 6)).toEqual(lines);
    expect(savedEditKey('pre-game', 6)).toBe('mixbox:box-edit:pre-game:6');
    expect(savedEditKey('pre-game', 6, 'ai')).toBe(
      'mixbox:box-edit:ai:pre-game:6',
    );
    clearSavedEdit('pre-game', 6, 'ai');
    expect(readSavedEdit('pre-game', 6, 'ai')).toBeNull();
    expect(readSavedEdit('pre-game', 6)).toEqual(lines);
  });

  it('clear forgets the edit', () => {
    writeSavedEdit('pre-game', 6, lines);
    clearSavedEdit('pre-game', 6);
    expect(readSavedEdit('pre-game', 6)).toBeNull();
  });

  it.each([
    ['broken JSON', '[{'],
    ['not a list', '{"variantId":1}'],
    ['zero packages', '[{"variantId":1,"packages":0}]'],
    ['a text id', '[{"variantId":"1","packages":1}]'],
  ])('ignores %s', (_case, raw) => {
    sessionStorage.setItem(savedEditKey('pre-game', 6), raw);
    expect(readSavedEdit('pre-game', 6)).toBeNull();
  });

  it('survives blocked storage', () => {
    expect(() =>
      writeSavedEdit('pre-game', 6, lines, undefined, blocked),
    ).not.toThrow();
    expect(readSavedEdit('pre-game', 6, undefined, blocked)).toBeNull();
    expect(() =>
      clearSavedEdit('pre-game', 6, undefined, blocked),
    ).not.toThrow();
  });
});

// covers shared-box-editor AC2, AC8 — bug: a saved edit from earlier in the
// session held more packages than a size has now, and the quote answered 400
describe('restoredEdit', () => {
  beforeEach(() => sessionStorage.clear());

  const wine = (id: number, inStock: number) =>
    ({
      variant: variant({ id, inStock }),
      sizes: [variant({ id: 21, inStock: 9 }), variant({ id: 22, inStock })],
    }) as BoxItem;
  // The rosé (22) is in the box only as an offered option of the wine line
  const packed = (roseStock: number) =>
    ({
      urlName: 'bachelor-party',
      participants: 10,
      lines: [
        {
          items: [wine(21, 9)],
          kept: 0,
          options: [{ items: [wine(22, roseStock)] }],
        },
      ],
    }) as unknown as BoxDetail;

  it('brings the saved edit down to the stock the packed box knows now', () => {
    writeSavedEdit('bachelor-party', 10, [
      { variantId: 21, packages: 2 },
      { variantId: 22, packages: 8 },
      { variantId: 7, packages: 1 },
    ]);
    expect(restoredEdit(packed(6))).toEqual([
      { variantId: 21, packages: 2 },
      { variantId: 22, packages: 6 },
      { variantId: 7, packages: 1 },
    ]);
  });

  it('leaves out a size that sold out since', () => {
    writeSavedEdit('bachelor-party', 10, [
      { variantId: 21, packages: 2 },
      { variantId: 22, packages: 3 },
    ]);
    expect(restoredEdit(packed(0))).toEqual([{ variantId: 21, packages: 2 }]);
  });

  it('is null when nothing was saved', () => {
    expect(restoredEdit(packed(6))).toBeNull();
  });
});
