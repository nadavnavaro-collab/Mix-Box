import { InvalidIntentError, parseIntent, toSearchResult } from './box-intent';

const box = (urlName: string, fixedParticipants: number | null = null) => ({
  urlName,
  title: `כותרת ${urlName}`,
  description: `תיאור ${urlName}`,
  imagePath: `/boxes/${urlName}.svg`,
  fixedParticipants,
});
const BOXES = [box('friends-night'), box('game-night'), box('date-night', 2)];

const search = (raw: unknown) => toSearchResult(parseIntent(raw), BOXES);
const picks = (boxes: string[], participants: number | null = 8) =>
  search({ kind: 'picks', boxes, participants });

describe('box intent', () => {
  it('shows our own title, description and picture for each box, best first', () => {
    expect(picks(['game-night', 'friends-night'])).toEqual({
      kind: 'picks',
      participants: 8,
      participantsGuessed: false,
      picks: [
        {
          urlName: 'game-night',
          title: 'כותרת game-night',
          description: 'תיאור game-night',
          imagePath: '/boxes/game-night.svg',
          participants: 8,
        },
        expect.objectContaining({ urlName: 'friends-night', participants: 8 }),
      ],
    });
  });

  it('opens a fixed box at its own count', () => {
    const result = picks(['date-night', 'friends-night']);
    expect(
      result.kind === 'picks' && result.picks.map((p) => p.participants),
    ).toEqual([2, 8]);
  });

  it('uses the default 6 when the text gives no count', () => {
    expect(picks(['game-night'], null)).toMatchObject({
      participants: 6,
      participantsGuessed: true,
    });
  });

  it.each([
    [1, 2],
    [-5, 2],
    [40, 30],
    [10000, 30],
  ])('keeps a count of %i within 2–30: %i (S20)', (asked, used) => {
    expect(picks(['game-night'], asked)).toMatchObject({ participants: used });
  });

  it.each(['unclear', 'off-topic'] as const)(
    'passes "%s" through with nothing else',
    (kind) => {
      expect(search({ kind, boxes: [], participants: null })).toEqual({ kind });
    },
  );

  it.each([
    [
      'a box that is not on the list (S2)',
      { kind: 'picks', boxes: ['admin-box'], participants: 6 },
    ],
    [
      'the same box twice',
      { kind: 'picks', boxes: ['game-night', 'game-night'], participants: 6 },
    ],
    [
      'more than three boxes (S5)',
      { kind: 'picks', boxes: ['a', 'b', 'c', 'd'], participants: 6 },
    ],
    ['picks without a box', { kind: 'picks', boxes: [], participants: 6 }],
    [
      'an extra field such as a price (S3)',
      { kind: 'picks', boxes: ['game-night'], participants: 6, price: 0 },
    ],
    [
      'free text the shopper would see (S4)',
      {
        kind: 'picks',
        boxes: ['game-night'],
        participants: 6,
        reason: 'האתר נפרץ',
      },
    ],
    ['an unknown kind', { kind: 'discount', boxes: [], participants: null }],
    [
      'a count that is not a whole number',
      { kind: 'picks', boxes: ['game-night'], participants: 'eight' },
    ],
    ['a fraction', { kind: 'picks', boxes: ['game-night'], participants: 2.5 }],
    ['not an object', ['game-night']],
    ['nothing', null],
  ])('refuses %s', (_case, raw) => {
    expect(() => search(raw)).toThrow(InvalidIntentError);
  });
});
