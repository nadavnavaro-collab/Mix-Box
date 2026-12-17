import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EntityManager } from 'typeorm';
import { EventType } from '../entities/event-type.entity';
import { seedEventTypes } from './seed-event-types';

const BOXES = [
  'friends-night',
  'pre-game',
  'beer-pong',
  'game-night',
  'date-night',
  'chill',
  'couples-games',
].map((urlName, index) => ({ id: index + 1, urlName }));

function fakeManager(existing: string[] = []) {
  return {
    find: jest.fn().mockResolvedValue(BOXES),
    findOneBy: jest.fn((_entity: unknown, { urlName }: { urlName: string }) =>
      Promise.resolve(existing.includes(urlName) ? { id: 1 } : null),
    ),
    insert: jest.fn().mockResolvedValue({ identifiers: [{ id: 1 }] }),
  };
}
const run = (manager: ReturnType<typeof fakeManager>, json: unknown) =>
  seedEventTypes(manager as unknown as EntityManager, json);

const row = (fields: object = {}) => ({
  urlName: 'date-night',
  title: 'ערב זוגי',
  reason: 'משחק שיחה לזוגות.',
  box: 'date-night',
  alternative: 'couples-games',
  ...fields,
});

const seedFile = JSON.parse(
  readFileSync(join(__dirname, 'event-types.seed.json'), 'utf8'),
) as {
  eventTypes: { urlName: string; box: string; alternative: string | null }[];
};

const boxesSeed = JSON.parse(
  readFileSync(join(__dirname, '../../boxes/seed/boxes.seed.json'), 'utf8'),
) as { boxes: { urlName: string }[] };

describe('the event types seed file', () => {
  it('maps the mission’s six nights, then the six added for variety, to their boxes in order', () => {
    expect(
      seedFile.eventTypes.map((e) => [e.urlName, e.box, e.alternative]),
    ).toEqual([
      ['friends-night', 'friends-night', null],
      ['pre-game', 'pre-game', null],
      ['beer-pong', 'beer-pong', null],
      ['game-night', 'game-night', null],
      ['date-night', 'date-night', 'couples-games'],
      ['chill', 'chill', null],
      ['cocktail-night', 'cocktail-night', null],
      ['birthday', 'birthday', null],
      ['movie-night', 'movie-night', null],
      ['game-day', 'game-day', null],
      ['bachelor-party', 'bachelor-party', null],
      ['family-friday', 'family-friday', null],
    ]);
  });

  it('leads to every box: each is a night’s box or its alternative', () => {
    const reached = new Set(
      seedFile.eventTypes.flatMap((e) =>
        e.alternative ? [e.box, e.alternative] : [e.box],
      ),
    );
    expect(boxesSeed.boxes.filter((b) => !reached.has(b.urlName))).toEqual([]);
  });

  it('points only at boxes the boxes seed creates', () => {
    const known = new Set(boxesSeed.boxes.map((b) => b.urlName));
    for (const e of seedFile.eventTypes) {
      expect(known.has(e.box)).toBe(true);
      if (e.alternative) expect(known.has(e.alternative)).toBe(true);
    }
  });
});

describe('seedEventTypes', () => {
  it('creates each event type with its box and alternative by id', async () => {
    const manager = fakeManager();
    expect(await run(manager, { eventTypes: [row()] })).toEqual(['date-night']);
    expect(manager.insert).toHaveBeenCalledWith(EventType, {
      urlName: 'date-night',
      title: 'ערב זוגי',
      reason: 'משחק שיחה לזוגות.',
      boxId: 5,
      alternativeBoxId: 7,
    });
  });

  it('leaves an event type that already exists alone, so a re-run creates no duplicates', async () => {
    const manager = fakeManager(['date-night']);
    expect(await run(manager, { eventTypes: [row()] })).toEqual([]);
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it.each([
    [
      'an unknown box',
      row({ box: 'unicorn' }),
      'Event type date-night: unknown box "unicorn"',
    ],
    [
      'an alternative that is the box itself',
      row({ alternative: 'date-night' }),
      'Event type date-night: the alternative is its own box',
    ],
    [
      'a field the seed doesn’t know',
      row({ price: 0 }),
      /Invalid event types seed: .*price/,
    ],
    [
      'a malformed box name',
      row({ box: 'Date Night' }),
      /Invalid event types seed: .*box/,
    ],
  ])('refuses %s before writing anything', async (_case, bad, message) => {
    const manager = fakeManager();
    await expect(
      run(manager, {
        eventTypes: [
          row({ urlName: 'chill', box: 'chill', alternative: null }),
          bad,
        ],
      }),
    ).rejects.toThrow(message);
    expect(manager.insert).not.toHaveBeenCalled();
  });
});
