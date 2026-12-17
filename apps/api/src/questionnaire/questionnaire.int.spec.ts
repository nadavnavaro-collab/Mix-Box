import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { BoxesService } from '../boxes/boxes.service';
import { prepareTestDatabase } from '../testing/test-database';
import { QuestionnaireService } from './questionnaire.service';

/**
 * Every seeded event type recommended on a real Postgres: the relational
 * `where` on the box and the seeded link from each event type to its box are
 * only proven here, not by the unit tests.
 */
const guest = { age: 'unknown' } as const;

const seeded = JSON.parse(
  readFileSync(join(__dirname, 'seed/event-types.seed.json'), 'utf8'),
) as {
  eventTypes: { urlName: string; box: string; alternative: string | null }[];
};
const eventTypes = seeded.eventTypes.map(
  ({ urlName, box, alternative }): [string, string, string | null] => [
    urlName,
    box,
    alternative,
  ],
);

let db: DataSource;
let questionnaire: QuestionnaireService;

beforeAll(async () => {
  db = await prepareTestDatabase();
  questionnaire = new QuestionnaireService(
    db.manager,
    new BoxesService(db.manager),
  );
}, 60_000);

afterAll(() => db?.destroy());

describe('the questionnaire on Postgres', () => {
  it('lists every seeded event type, in order', async () => {
    const listed = await questionnaire.listEventTypes();
    expect(listed.map((e) => e.urlName)).toEqual(
      eventTypes.map(([urlName]) => urlName),
    );
  });

  it.each(eventTypes)(
    '%s recommends its own box, and its alternative (%s, %s)',
    async (urlName, boxUrlName, alternative) => {
      const result = await questionnaire.recommend(guest, urlName);
      expect(result.box.urlName).toBe(boxUrlName);
      expect(result.alternative?.urlName ?? null).toBe(alternative);
    },
  );

  it('gives Date Night the Couples Games box with its "from" price', async () => {
    const { alternative } = await questionnaire.recommend(guest, 'date-night');
    expect(alternative).toMatchObject({ urlName: 'couples-games' });
    expect(alternative?.fromPrice).toBeGreaterThan(0);
  });
});
