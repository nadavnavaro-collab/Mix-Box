import { BoxGroup } from '@mixbox/contracts';
import type { DataSource, EntityManager } from 'typeorm';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { packStoredBox } from '../boxes/box-packing';
import { BoxesService, participantsFor } from '../boxes/boxes.service';
import { Box } from '../boxes/entities/box.entity';
import { prepareTestDatabase } from '../testing/test-database';
import { essentialsUnavailable } from './box-quote.queries';
import { BoxQuoteService } from './box-quote.service';

/**
 * The quote and the packed box on a real Postgres: every line carries all of
 * its product's sizes for sale, so the editor never asks for them again.
 */
const adult = { age: 'adult' } as const;

let db: DataSource;
let quotes: BoxQuoteService;
let boxes: BoxesService;

beforeAll(async () => {
  db = await prepareTestDatabase();
  quotes = new BoxQuoteService(db.manager);
  boxes = new BoxesService(db.manager);
}, 60_000);

afterAll(() => db?.destroy());

const sizesForSale = (urlName: string) =>
  db
    .getRepository(ProductVariant)
    .count({ where: { product: { urlName }, isForSale: true } });

describe('box lines carry their sizes on Postgres', () => {
  it('in a quote, each line lists its product’s sizes for sale', async () => {
    const cola = await db.getRepository(ProductVariant).findOneOrFail({
      where: { product: { urlName: 'cola' }, isForSale: true },
    });
    const { lines } = await quotes.quote(adult, {
      lines: [{ variantId: cola.id, packages: 1 }],
    });
    expect(lines[0].sizes).toHaveLength(await sizesForSale('cola'));
    expect(lines[0].sizes.map((size) => size.id)).toContain(cola.id);
  });

  it('in a packed box, each item lists its product’s sizes for sale', async () => {
    const box = await boxes.getBox(adult, 'pre-game', 6);
    const items = box.lines.flatMap((line) => line.items);
    for (const item of items) {
      expect(item.sizes).toHaveLength(await sizesForSale(item.productUrlName));
      expect(item.sizes.map((size) => size.id)).toContain(item.variant.id);
    }
  });
});

/**
 * The quote asks the database whether a box's essentials are all sold out;
 * the box page reads the engine's `PackedBox.essentialsUnavailable`. One rule,
 * two places: this keeps them from drifting apart.
 */
describe('sold-out essentials: the quote and the engine agree on Postgres', () => {
  const guest = { age: 'unknown' } as const;

  async function bothAnswers(manager: EntityManager) {
    const boxes = await manager.find(Box, {
      where: { isActive: true },
      relations: { rules: true },
      order: { id: 'ASC', rules: { id: 'ASC' } },
    });
    return Promise.all(
      boxes.map(async (box) => {
        const { packed } = await packStoredBox(
          manager,
          box,
          participantsFor(box),
          guest,
        );
        return {
          box: box.urlName,
          engine: packed.essentialsUnavailable,
          quote: await essentialsUnavailable(manager, box.urlName),
        };
      }),
    );
  }

  it('with the seeded stock: every essential in stock, both say no', async () => {
    const answers = await bothAnswers(db.manager);
    expect(answers.length).toBeGreaterThan(0);
    for (const answer of answers) {
      expect(answer).toEqual({ ...answer, engine: false, quote: false });
    }
  });

  it('with every essential sold out: both say yes for every box with essentials', async () => {
    const runner = db.createQueryRunner();
    await runner.startTransaction();
    try {
      await runner.query(
        `UPDATE product_variant SET "inStock" = 0 WHERE "productId" IN (
           SELECT p.id FROM product p
           JOIN subcategory s ON s.id = p."subcategoryId"
           JOIN category c ON c.id = s."categoryId"
           WHERE c."boxGroup" = $1)`,
        [BoxGroup.ESSENTIALS],
      );
      const answers = await bothAnswers(runner.manager);
      expect(answers.some((a) => a.engine)).toBe(true);
      for (const answer of answers) {
        expect(answer.quote).toBe(answer.engine);
      }
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });
});
