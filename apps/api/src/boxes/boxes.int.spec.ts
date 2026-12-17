import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BoxGroup, type BoxDetail } from '@mixbox/contracts';
import type { DataSource } from 'typeorm';
import { prepareTestDatabase } from '../testing/test-database';
import { BoxesService } from './boxes.service';

/**
 * Every seeded box packed by the real engine on a real Postgres: whatever a
 * recipe asks for, the box comes out whole for a guest and for an adult.
 */
const guest = { age: 'unknown' } as const;
const adult = { age: 'adult' } as const;

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(join(__dirname, path), 'utf8'));
const urlNames = readJson<{ boxes: { urlName: string }[] }>(
  'seed/boxes.seed.json',
).boxes.map((box) => box.urlName);

/** The alcoholic products: those in the catalog's alcoholic categories. */
const catalog = readJson<{
  categories: {
    urlName: string;
    isAlcoholic?: boolean;
    subcategories: { urlName: string }[];
  }[];
  products: { urlName: string; subcategory: string; isAdultThemed?: boolean }[];
}>('../catalog/seed/catalog.seed.json');
const alcoholicSubcategories = new Set(
  catalog.categories
    .filter((category) => category.isAlcoholic)
    .flatMap((category) => category.subcategories.map((s) => s.urlName)),
);
const alcoholic = new Set(
  catalog.products
    .filter((product) => alcoholicSubcategories.has(product.subcategory))
    .map((product) => product.urlName),
);
/** What the age rule hides from a guest: alcohol and adult-themed products. */
const forAdults = new Set([
  ...alcoholic,
  ...catalog.products
    .filter((product) => product.isAdultThemed)
    .map((product) => product.urlName),
]);

let db: DataSource;
let boxes: BoxesService;

beforeAll(async () => {
  db = await prepareTestDatabase();
  boxes = new BoxesService(db.manager);
}, 60_000);

afterAll(() => db?.destroy());

const groupsOf = (box: BoxDetail) =>
  new Set(box.lines.flatMap((line) => line.items.map((item) => item.group)));
const productsOf = (box: BoxDetail) =>
  box.lines.flatMap((line) => line.items.map((item) => item.productUrlName));

const cases = urlNames.flatMap((urlName) =>
  [6, 20].map((participants): [string, number] => [urlName, participants]),
);

describe('every seeded box on Postgres', () => {
  it('lists all of them, each with a "from" price', async () => {
    const list = await boxes.listBoxes(guest);
    expect(list.map((box) => box.urlName)).toEqual(urlNames);
    expect(list.every((box) => (box.fromPrice ?? 0) > 0)).toBe(true);
  });

  it('knows which products are alcoholic', () => {
    expect(alcoholic.has('vodka')).toBe(true);
    expect(alcoholic.has('alcohol-free-beer')).toBe(false);
    expect(forAdults.has('party-card-game')).toBe(true);
  });

  it.each(cases)(
    '%s for %i packs into all four groups for a guest and an adult',
    async (urlName, participants) => {
      for (const viewer of [guest, adult]) {
        const box = await boxes.getBox(viewer, urlName, participants);
        expect([...groupsOf(box)].sort()).toEqual(
          [...Object.values(BoxGroup)].sort(),
        );
        expect(box.regularTotal).toBeGreaterThan(0);
        // All four groups: a full box, so the box discount applies
        expect(box.price.percent).toBeGreaterThan(0);
        expect(box.price.discount).toBeGreaterThan(0);
        expect(box.price.finalPrice).toBe(
          box.regularTotal - box.price.discount,
        );
      }
    },
  );

  it.each([guest, adult])(
    'the list\'s "from" price is the packed box\'s price after the discount (%o)',
    async (viewer) => {
      for (const summary of await boxes.listBoxes(viewer)) {
        const box = await boxes.getBox(viewer, summary.urlName);
        expect(box.price.percent).toBeGreaterThan(0);
        expect(summary.fromPrice).toBe(box.price.finalPrice);
        expect(summary.fromPrice).toBeLessThan(box.regularTotal);
      }
    },
  );

  it.each(urlNames)(
    '%s shows a guest nothing for adults only',
    async (urlName) => {
      const box = await boxes.getBox(guest, urlName, 6);
      expect(productsOf(box).filter((name) => forAdults.has(name))).toEqual([]);
    },
  );

  // Two lines falling back to one product would be rounded up twice
  it.each(urlNames)(
    '%s gives a guest each product on one line only',
    async (urlName) => {
      const products = productsOf(await boxes.getBox(guest, urlName, 6));
      expect(products).toEqual([...new Set(products)]);
    },
  );

  // The editor swaps an option in for the items after `kept`
  it.each(urlNames)(
    "%s says how many of each line's items are its own stock",
    async (urlName) => {
      const box = await boxes.getBox(adult, urlName, 20);
      for (const line of box.lines) {
        expect(Number.isInteger(line.kept)).toBe(true);
        expect(line.kept).toBeGreaterThanOrEqual(0);
        expect(line.kept).toBeLessThanOrEqual(line.items.length);
      }
    },
  );
});
