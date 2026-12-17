import { BoxGroup } from '@mixbox/contracts';
import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  findActiveBox,
  type PackedStoredBox,
  packStoredBox,
} from './box-packing';
import { BoxPrice } from './entities/box-price.entity';
import { Box } from './entities/box.entity';
import {
  BoxesService,
  participantsFor,
  refreshBoxPrices,
} from './boxes.service';

jest.mock('./box-packing');
const findBox = jest.mocked(findActiveBox);
const pack = jest.mocked(packStoredBox);

const box = (id: number, fixedParticipants: number | null = null) =>
  Object.assign(new Box(), {
    id,
    urlName: `box-${id}`,
    name: `Box ${id}`,
    title: '…',
    description: '…',
    imagePath: `/boxes/box-${id}.svg`,
    fixedParticipants,
    isActive: true,
    rules: [],
  });

const packed = (regularTotal: number) => ({
  packed: {
    lines: [],
    notices: [],
    regularTotal,
    essentialsUnavailable: false,
  },
  products: new Map(),
});

/** One filled line per core group: a full box, for `refreshBoxPrices` (it maps no items). */
const fullPacked = (regularTotal: number) =>
  ({
    packed: {
      lines: Object.values(BoxGroup).map((group) => ({
        group,
        items: [{}],
        lineTotal: 0,
        notices: [],
        options: [],
      })),
      notices: [],
      regularTotal,
      essentialsUnavailable: false,
    },
    products: new Map(),
  }) as unknown as PackedStoredBox;

function fakeManager(boxes: Box[], prices: Partial<BoxPrice>[] = []) {
  return {
    find: jest.fn((entity: unknown) =>
      Promise.resolve(entity === BoxPrice ? prices : boxes),
    ),
    upsert: jest.fn().mockResolvedValue(undefined),
  };
}
const asManager = (m: ReturnType<typeof fakeManager>) =>
  m as unknown as EntityManager;

beforeEach(() => jest.clearAllMocks());

describe('participantsFor', () => {
  it('a fixed box always opens for its count', () => {
    expect(participantsFor(box(1, 2), 10)).toBe(2);
  });
  it('else the shopper’s count, else the default 6', () => {
    expect(participantsFor(box(1), 9)).toBe(9);
    expect(participantsFor(box(1))).toBe(6);
  });
});

describe('BoxesService', () => {
  it('lists active boxes priced on read: the stored regular total, discounted when the box came out full', async () => {
    const manager = fakeManager(
      [box(1), box(2), box(3)],
      [
        // 298.70 ₪ full: 12% off, 262.86 ₪
        { boxId: 1, regularTotal: 29870, full: true },
        // not full: no discount
        { boxId: 3, regularTotal: 29870, full: false },
      ],
    );
    const service = new BoxesService(asManager(manager));
    const list = await service.listBoxes({ age: 'adult' });
    expect(list.map((b) => [b.id, b.fromPrice])).toEqual([
      [1, 26286],
      [2, null],
      [3, 29870],
    ]);
    expect(manager.find).toHaveBeenCalledWith(BoxPrice, {
      where: { adult: true },
    });
  });

  it('asks for the guest prices without an 18+ declaration', async () => {
    const manager = fakeManager([]);
    await new BoxesService(asManager(manager)).listBoxes({ age: 'minor' });
    expect(manager.find).toHaveBeenCalledWith(BoxPrice, {
      where: { adult: false },
    });
  });

  describe('findSummary', () => {
    const managerWith = (found: Box | null, price: Partial<BoxPrice> | null) =>
      ({
        findOne: jest.fn((entity: unknown) =>
          Promise.resolve(entity === BoxPrice ? price : found),
        ),
      }) as unknown as EntityManager & { findOne: jest.Mock };

    it('returns one active box priced on read by the same rule as the list, for the viewer’s age', async () => {
      const manager = managerWith(box(3), {
        boxId: 3,
        regularTotal: 29515,
        full: true,
      });
      const summary = await new BoxesService(manager).findSummary(
        { age: 'minor' },
        'box-3',
      );
      // 295.15 ₪ full: 12% off, 259.73 ₪
      expect(summary).toMatchObject({ urlName: 'box-3', fromPrice: 25973 });
      expect(manager.findOne).toHaveBeenCalledWith(Box, {
        where: { urlName: 'box-3', isActive: true },
      });
      expect(manager.findOne).toHaveBeenCalledWith(BoxPrice, {
        where: { boxId: 3, adult: false },
      });
    });

    it('is null for an unknown or inactive box, without asking for a price', async () => {
      const manager = managerWith(null, null);
      expect(
        await new BoxesService(manager).findSummary({ age: 'adult' }, 'gone'),
      ).toBeNull();
      expect(manager.findOne).toHaveBeenCalledTimes(1);
    });

    it('a box that did not come out full keeps its regular total', async () => {
      const manager = managerWith(box(3), {
        boxId: 3,
        regularTotal: 29515,
        full: false,
      });
      expect(
        (await new BoxesService(manager).findSummary({ age: 'adult' }, 'box-3'))
          ?.fromPrice,
      ).toBe(29515);
    });

    it('has no "from" price when none is stored yet', async () => {
      const manager = managerWith(box(4), null);
      expect(
        (await new BoxesService(manager).findSummary({ age: 'adult' }, 'box-4'))
          ?.fromPrice,
      ).toBeNull();
    });
  });

  it('packs the box for the asked count and the viewer', async () => {
    findBox.mockResolvedValue(box(1));
    pack.mockResolvedValue(packed(26650));
    const manager = asManager(fakeManager([]));
    const detail = await new BoxesService(manager).getBox(
      { age: 'unknown' },
      'box-1',
      7,
    );
    expect(pack).toHaveBeenCalledWith(manager, box(1), 7, { age: 'unknown' });
    expect(detail).toMatchObject({
      urlName: 'box-1',
      participants: 7,
      regularTotal: 26650,
      // an empty packed box is not full: no discount
      price: { percent: 0, discount: 0, finalPrice: 26650, next: null },
    });
  });

  it('keeps a fixed box at its count whatever is asked', async () => {
    findBox.mockResolvedValue(box(5, 2));
    pack.mockResolvedValue(packed(26020));
    const detail = await new BoxesService(asManager(fakeManager([]))).getBox(
      { age: 'unknown' },
      'box-5',
      10,
    );
    expect(detail.participants).toBe(2);
  });

  it('an unknown or inactive box is a 404', async () => {
    findBox.mockResolvedValue(null);
    await expect(
      new BoxesService(asManager(fakeManager([]))).getBox(
        { age: 'unknown' },
        'nope',
      ),
    ).rejects.toThrow(NotFoundException);
    expect(pack).not.toHaveBeenCalled();
  });
});

describe('refreshBoxPrices', () => {
  /** An empty packed box is not full. */
  const row = (
    boxId: number,
    adult: boolean,
    participants: number,
    regularTotal: number,
  ) => ({ boxId, adult, participants, regularTotal, full: false });

  it('stores a guest and an adult price per box at its default count', async () => {
    const manager = fakeManager([box(1), box(5, 2)]);
    pack.mockImplementation(async (_m, b, participants, viewer) =>
      packed(
        b.id * 1000 + participants * 10 + (viewer.age === 'adult' ? 1 : 0),
      ),
    );
    expect(await refreshBoxPrices(asManager(manager))).toBe(4);
    expect(manager.upsert).toHaveBeenCalledWith(
      BoxPrice,
      [
        row(1, false, 6, 1060),
        row(1, true, 6, 1061),
        row(5, false, 2, 5020),
        row(5, true, 2, 5021),
      ],
      ['boxId', 'adult'],
    );
  });

  it('stores what packing produced, the regular total and whether the box came out full, never a price', async () => {
    const manager = fakeManager([box(1)]);
    pack.mockResolvedValue(fullPacked(35000));
    await refreshBoxPrices(asManager(manager));
    const [, rows] = manager.upsert.mock.calls[0];
    expect(rows).toEqual([
      {
        boxId: 1,
        adult: false,
        participants: 6,
        regularTotal: 35000,
        full: true,
      },
      {
        boxId: 1,
        adult: true,
        participants: 6,
        regularTotal: 35000,
        full: true,
      },
    ]);
  });

  it('a box whose essentials are all sold out is stored as full', async () => {
    const manager = fakeManager([box(1)]);
    const soldOutEssentials = fullPacked(35000);
    soldOutEssentials.packed = {
      ...soldOutEssentials.packed,
      lines: soldOutEssentials.packed.lines.filter(
        (line) => line.group !== BoxGroup.ESSENTIALS,
      ),
      essentialsUnavailable: true,
    };
    pack.mockResolvedValue(soldOutEssentials);
    await refreshBoxPrices(asManager(manager));
    const [, rows] = manager.upsert.mock.calls[0];
    expect(rows.map((r: { full: boolean }) => r.full)).toEqual([true, true]);
  });

  it('writes nothing without active boxes', async () => {
    const manager = fakeManager([]);
    expect(await refreshBoxPrices(asManager(manager))).toBe(0);
    expect(manager.upsert).not.toHaveBeenCalled();
  });
});
