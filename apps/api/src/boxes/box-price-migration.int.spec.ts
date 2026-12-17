import type { DataSource } from 'typeorm';
import { BoxPriceFull1795100000000 } from '../database/migrations/1795100000000-BoxPriceFull';
import { prepareTestDatabase } from '../testing/test-database';
import { refreshBoxPrices } from './boxes.service';

/**
 * The `BoxPriceFull` migration on a real Postgres, with rows already in
 * `box_price` (as a deployed database has): it fills `full` before making it
 * NOT NULL, and its down step undoes it.
 */
let db: DataSource;

beforeAll(async () => {
  db = await prepareTestDatabase();
}, 60_000);

afterAll(() => db?.destroy());

const columns = async () =>
  (
    await db.query(
      `SELECT column_name, is_nullable, data_type FROM information_schema.columns WHERE table_name = 'box_price'`,
    )
  ).map((c: { column_name: string }) => c.column_name);

describe('BoxPriceFull migration', () => {
  it('stores whether the box came out full, and no price and no CHECK', async () => {
    expect(await columns()).toEqual(
      expect.arrayContaining(['regularTotal', 'full']),
    );
    expect(await columns()).not.toContain('finalPrice');
    const checks = await db.query(
      `SELECT conname FROM pg_constraint WHERE conrelid = 'box_price'::regclass AND contype = 'c'`,
    );
    expect(checks).toEqual([]);
  });

  it('leaves nothing for migration:generate: the schema matches the entities', async () => {
    const pending = await db.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('down drops the column; up on existing rows fills it, then NOT NULL', async () => {
    const rowsBefore = await db.query(
      `SELECT COUNT(*)::int AS n FROM box_price`,
    );
    expect(rowsBefore[0].n).toBeGreaterThan(0);

    // its own down/up, not undoLastMigration: a later migration (UsersInit)
    // would be the one undone
    const migration = new BoxPriceFull1795100000000();
    const runner = db.createQueryRunner();
    try {
      await migration.down(runner);
      expect(await columns()).not.toContain('full');

      await migration.up(runner);
    } finally {
      await runner.release();
    }
    const filled = await db.query(
      `SELECT COUNT(*)::int AS n FROM box_price WHERE "full" = false`,
    );
    expect(filled[0].n).toBe(rowsBefore[0].n);
    const [full] = await db.query(
      `SELECT is_nullable FROM information_schema.columns WHERE table_name = 'box_price' AND column_name = 'full'`,
    );
    expect(full.is_nullable).toBe('NO');

    // until the next refresh the list shows regular totals; after it, discounts
    await db.transaction(refreshBoxPrices);
    const fullNow = await db.query(
      `SELECT COUNT(*)::int AS n FROM box_price WHERE "full" = true`,
    );
    expect(fullNow[0].n).toBe(rowsBefore[0].n);
  });
});
