import { BoxGroup } from '@mixbox/contracts';
import type { DataSource, EntityManager } from 'typeorm';
import { Box } from '../boxes/entities/box.entity';
import { prepareTestDatabase } from '../testing/test-database';
import {
  essentialsUnavailable,
  essentialsUnavailableByBox,
} from './box-quote.queries';

/**
 * The cart prices boxes by id, deactivated ones included; the editor's quote
 * asks by url name. One rule: both must answer the same for every box.
 */
let db: DataSource;

beforeAll(async () => {
  db = await prepareTestDatabase();
}, 60_000);

afterAll(() => db?.destroy());

async function inRollback(work: (manager: EntityManager) => Promise<void>) {
  const runner = db.createQueryRunner();
  await runner.startTransaction();
  try {
    await work(runner.manager);
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
  }
}

async function bothAnswers(manager: EntityManager) {
  const boxes = await manager.find(Box, { order: { id: 'ASC' } });
  const byId = await essentialsUnavailableByBox(
    manager,
    boxes.map((box) => box.id),
  );
  return Promise.all(
    boxes.map(async (box) => ({
      box: box.urlName,
      byUrlName: await essentialsUnavailable(manager, box.urlName),
      byId: byId.get(box.id),
    })),
  );
}

const SELL_OUT_ESSENTIALS = `UPDATE product_variant SET "inStock" = 0 WHERE "productId" IN (
  SELECT p.id FROM product p
  JOIN subcategory s ON s.id = p."subcategoryId"
  JOIN category c ON c.id = s."categoryId"
  WHERE c."boxGroup" = $1)`;

describe('essentials by box id on Postgres (persistent-cart AC6, T2)', () => {
  it('agrees with the url-name lookup on the seeded stock', async () => {
    const answers = await bothAnswers(db.manager);
    expect(answers.length).toBeGreaterThan(0);
    for (const answer of answers) {
      expect(answer.byId).toBe(answer.byUrlName);
    }
  });

  it('agrees with the url-name lookup with every essential sold out', async () => {
    await inRollback(async (manager) => {
      await manager.query(SELL_OUT_ESSENTIALS, [BoxGroup.ESSENTIALS]);
      const answers = await bothAnswers(manager);
      expect(answers.some((answer) => answer.byId === true)).toBe(true);
      for (const answer of answers) {
        expect(answer.byId).toBe(answer.byUrlName);
      }
    });
  });

  it('still answers for a box deactivated after it was added', async () => {
    await inRollback(async (manager) => {
      await manager.query(SELL_OUT_ESSENTIALS, [BoxGroup.ESSENTIALS]);
      const before = await essentialsUnavailableByBox(
        manager,
        (await manager.find(Box)).map((box) => box.id),
      );
      const soldOutId = [...before].find(([, unavailable]) => unavailable)?.[0];
      if (soldOutId === undefined) throw new Error('no box with essentials');
      await manager.update(Box, { id: soldOutId }, { isActive: false });

      const after = await essentialsUnavailableByBox(manager, [soldOutId]);
      expect(after.get(soldOutId)).toBe(true);
    });
  });

  it('answers false for a box id it doesn’t know and nothing for no ids', async () => {
    expect(
      (await essentialsUnavailableByBox(db.manager, [999_999])).get(999_999),
    ).toBe(false);
    expect((await essentialsUnavailableByBox(db.manager, [])).size).toBe(0);
  });
});
