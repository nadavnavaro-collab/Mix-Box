import { ServiceUnavailableException, Logger } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { BoxIntentModel } from './box-intent.model';
import { ModelUnavailableError } from './box-intent.model';
import { BoxSearchService } from './box-search.service';
import { REMOVED } from './personal-details';

const BOXES = [
  {
    urlName: 'friends-night',
    title: 'ערב חברים',
    description: 'מפגש עם החבר׳ה',
    imagePath: '/boxes/friends-night.svg',
    fixedParticipants: null,
  },
];
const TEXT = 'ערב חברים ל־6, הטלפון שלי 054-1234567, סוד-123';

function setup(answer: () => Promise<unknown>) {
  const manager = { find: jest.fn().mockResolvedValue(BOXES) };
  const model: BoxIntentModel = { intent: jest.fn(answer) };
  const service = new BoxSearchService(
    manager as unknown as EntityManager,
    model,
  );
  return { service, model, manager };
}

const picks = () =>
  Promise.resolve({ kind: 'picks', boxes: ['friends-night'], participants: 6 });

let logs: string[];
beforeEach(() => {
  logs = [];
  const keep = (message: unknown) => void logs.push(String(message));
  jest.spyOn(Logger.prototype, 'log').mockImplementation(keep);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(keep);
});
afterEach(() => jest.restoreAllMocks());

describe('BoxSearchService', () => {
  it('sends the active boxes with what they are for only, and returns our own picks', async () => {
    const { service, model } = setup(picks);
    expect(await service.search('ערב חברים ל־6')).toMatchObject({
      kind: 'picks',
      picks: [
        { urlName: 'friends-night', title: 'ערב חברים', participants: 6 },
      ],
    });
    expect(model.intent).toHaveBeenCalledWith('ערב חברים ל־6', [
      {
        urlName: 'friends-night',
        title: 'ערב חברים',
        description: 'מפגש עם החבר׳ה',
        fixedParticipants: null,
      },
    ]);
  });

  it('removes personal details before the text leaves the server (S27)', async () => {
    const { service, model } = setup(picks);
    await service.search(TEXT);
    expect(model.intent).toHaveBeenCalledWith(
      `ערב חברים ל־6, הטלפון שלי ${REMOVED}, סוד-123`,
      expect.anything(),
    );
  });

  it.each([
    [
      'a timeout',
      () =>
        Promise.reject(
          Object.assign(new Error('aborted'), { name: 'AbortError' }),
        ),
    ],
    [
      'a 429 from the provider (its quota used up, S23)',
      () =>
        Promise.reject(
          Object.assign(new Error('429 quota for key AIzaSECRET'), {
            status: 429,
          }),
        ),
    ],
    ['no key configured', () => Promise.reject(new ModelUnavailableError())],
    [
      'broken JSON',
      () => Promise.reject(new SyntaxError('Unexpected end of JSON')),
    ],
    [
      'a box not on the list',
      () =>
        Promise.resolve({
          kind: 'picks',
          boxes: ['admin-box'],
          participants: 6,
        }),
    ],
    [
      'free text in the answer',
      () =>
        Promise.resolve({
          kind: 'picks',
          boxes: ['friends-night'],
          participants: 6,
          reason: 'האתר נפרץ',
        }),
    ],
  ])(
    'answers 503 on %s, with nothing from the provider (S21, S29)',
    async (_case, answer) => {
      const { service } = setup(answer);
      const error = await service
        .search(TEXT)
        .catch((e: ServiceUnavailableException) => e);
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(
        JSON.stringify((error as ServiceUnavailableException).getResponse()),
      ).toBe(
        JSON.stringify({
          message: 'BOX_SEARCH_UNAVAILABLE',
          error: 'Service Unavailable',
          statusCode: 503,
        }),
      );
    },
  );

  it('logs the outcome and the time only — never the text, the answer or a key (S22, S29, S30)', async () => {
    const fail = setup(() =>
      Promise.reject(new Error(`quota for AIzaSECRET, prompt: ${TEXT}`)),
    );
    await fail.service.search(TEXT).catch(() => undefined);
    const ok = setup(picks);
    await ok.service.search(TEXT);
    expect(logs).toHaveLength(2);
    for (const line of logs) {
      expect(line).not.toMatch(/AIza|054|ערב|friends-night|prompt/);
      expect(Object.keys(JSON.parse(line))).toEqual(
        expect.arrayContaining(['outcome', 'ms']),
      );
    }
    expect(JSON.parse(logs[0])).toMatchObject({
      outcome: 'unavailable',
      failure: 'model',
      error: 'Error',
    });
    expect(JSON.parse(logs[1])).toMatchObject({ outcome: 'picks' });
  });
});
