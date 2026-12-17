import {
  type BoxDetail,
  type BoxSummary,
  DEFAULT_PARTICIPANTS,
} from '@mixbox/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { isAdult, type Viewer } from '../age/viewer';
import { findActiveBox, packStoredBox } from './box-packing';
import { isPackedBoxFull, priceBox, pricingOf } from './box-pricing';
import { toBoxDetail, toBoxSummary } from './box.mapper';
import { BoxPrice } from './entities/box-price.entity';
import { Box } from './entities/box.entity';

/** A box opens for its fixed count, else the shopper's, else the default. */
export const participantsFor = (box: Box, asked?: number) =>
  box.fixedParticipants ?? asked ?? DEFAULT_PARTICIPANTS;

/** The list's "from" price: the box discount applied now, on what packing stored. */
const fromPrice = ({ regularTotal, full }: BoxPrice) =>
  pricingOf(regularTotal, full).finalPrice;

@Injectable()
export class BoxesService {
  constructor(@InjectEntityManager() private readonly manager: EntityManager) {}

  /**
   * Active boxes in id order, each with its "from" price for this viewer:
   * the stored regular total, discounted on read when the box came out full.
   */
  async listBoxes(viewer: Viewer): Promise<BoxSummary[]> {
    const [boxes, prices] = await Promise.all([
      this.manager.find(Box, {
        where: { isActive: true },
        order: { id: 'ASC' },
      }),
      this.manager.find(BoxPrice, { where: { adult: isAdult(viewer) } }),
    ]);
    const priceOf = new Map(prices.map((p) => [p.boxId, fromPrice(p)]));
    return boxes.map((box) => toBoxSummary(box, priceOf.get(box.id) ?? null));
  }

  /**
   * One active box's summary with its "from" price for this viewer, or null
   * when the box is unknown or off sale: the same rule as `listBoxes`, for a
   * caller that needs one box (the questionnaire's alternative).
   */
  async findSummary(
    viewer: Viewer,
    urlName: string,
  ): Promise<BoxSummary | null> {
    const box = await this.manager.findOne(Box, {
      where: { urlName, isActive: true },
    });
    if (!box) return null;
    const price = await this.manager.findOne(BoxPrice, {
      where: { boxId: box.id, adult: isAdult(viewer) },
    });
    return toBoxSummary(box, price ? fromPrice(price) : null);
  }

  /**
   * The box packed for the participants, with the box discount applied; an
   * unknown or inactive box is a 404.
   */
  async getBox(
    viewer: Viewer,
    urlName: string,
    participants?: number,
  ): Promise<BoxDetail> {
    const box = await findActiveBox(this.manager, urlName);
    if (!box) throw new NotFoundException(`Box "${urlName}" not found`);
    const count = participantsFor(box, participants);
    const { packed, products } = await packStoredBox(
      this.manager,
      box,
      count,
      viewer,
    );
    return toBoxDetail(box, count, packed, products, priceBox(packed));
  }
}

/**
 * Recomputes what every active box's "from" price is read from — its regular
 * total and whether it came out full — for a viewer with and without an 18+
 * declaration, at its default participant count. Run when recipes, stock or
 * prices change: by the seed today, by stock and price updates once they
 * exist. The discount itself is applied on read (`listBoxes`).
 */
export async function refreshBoxPrices(
  manager: EntityManager,
): Promise<number> {
  const boxes = await manager.find(Box, {
    where: { isActive: true },
    relations: { rules: true },
  });
  const rows: Omit<BoxPrice, 'box' | 'computedAt'>[] = [];
  for (const box of boxes) {
    const participants = participantsFor(box);
    for (const adult of [false, true]) {
      const viewer: Viewer = { age: adult ? 'adult' : 'unknown' };
      const { packed } = await packStoredBox(
        manager,
        box,
        participants,
        viewer,
      );
      rows.push({
        boxId: box.id,
        adult,
        participants,
        regularTotal: packed.regularTotal,
        full: isPackedBoxFull(packed),
      });
    }
  }
  if (rows.length > 0) {
    await manager.upsert(BoxPrice, rows, ['boxId', 'adult']);
  }
  return rows.length;
}
