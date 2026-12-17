import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerModule } from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { Box } from '../boxes/entities/box.entity';
import { THROTTLERS } from '../common/throttle';
import { BOX_INTENT_MODEL } from './box-intent.model';
import { SEARCHES_PER_DAY, SEARCHES_PER_MINUTE } from './box-search.controller';
import { BoxSearchModule } from './box-search.module';
import { BoxSearchService } from './box-search.service';

/**
 * HTTP tests of the box search through its real module (so its JSON-only
 * middleware is bound as in the app), with the service mocked.
 */
describe('box-search controller', () => {
  let app: NestExpressApplication;
  const searches = { search: jest.fn().mockResolvedValue({ kind: 'unclear' }) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(THROTTLERS), BoxSearchModule],
    })
      .overrideProvider(BoxSearchService)
      .useValue(searches)
      .overrideProvider(BOX_INTENT_MODEL)
      .useValue({})
      .overrideProvider(getRepositoryToken(Box))
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('api');
    configureApp(app);
    await app.init();
  });
  afterEach(() => app.close());

  const post = (body: unknown) =>
    request(app.getHttpServer())
      .post('/api/box-search')
      .send(body as object);

  it('passes the trimmed text and answers 200 — for any visitor, with or without 18+', async () => {
    const res = await post({ text: '  ערב משחקים ל־5  ' }).expect(200);
    expect(res.body).toEqual({ kind: 'unclear' });
    expect(searches.search).toHaveBeenCalledWith('ערב משחקים ל־5');
    await post({ text: 'ערב' }).set('Cookie', 'mixbox_age=0').expect(200);
  });

  it.each([
    ['501 characters (S13)', { text: 'א'.repeat(501) }],
    ['an empty text (S14)', { text: '' }],
    ['spaces only (S14)', { text: '   ' }],
    [
      'extra fields such as isAdult and price (S16)',
      { text: 'ערב', isAdult: true, price: 0 },
    ],
    ['a number (S17)', { text: 123 }],
    ['a list (S17)', { text: ['ערב'] }],
    ['no text', {}],
  ])('refuses %s with 400, without calling the model', async (_case, body) => {
    await post(body).expect(400);
    expect(searches.search).not.toHaveBeenCalled();
  });

  it('accepts 500 characters', async () => {
    await post({ text: 'א'.repeat(500) }).expect(200);
  });

  it('refuses a form post from another site with 415 (S25)', async () => {
    await request(app.getHttpServer())
      .post('/api/box-search')
      .type('form')
      .send('text=ערב')
      .expect(415);
    expect(searches.search).not.toHaveBeenCalled();
  });

  it.each(['/api/box-search/', '/api/BOX-SEARCH', '/api/Box-Search/'])(
    'refuses a form post to %s too, which Express routes to the same handler (S33)',
    async (path) => {
      await request(app.getHttpServer())
        .post(path)
        .type('form')
        .send('text=ערב')
        .expect(415);
      expect(searches.search).not.toHaveBeenCalled();
    },
  );

  it('refuses a body over 100 KB (the JSON parser’s limit) with 413 before validation (S26)', async () => {
    await post({ text: 'x', pad: 'y'.repeat(101 * 1024) }).expect(413);
    expect(searches.search).not.toHaveBeenCalled();
  });

  it(`answers 429 after ${SEARCHES_PER_MINUTE} searches a minute (S18)`, async () => {
    for (let i = 0; i < SEARCHES_PER_MINUTE; i++)
      await post({ text: 'ערב' }).expect(200);
    await post({ text: 'ערב' }).expect(429);
    expect(searches.search).toHaveBeenCalledTimes(SEARCHES_PER_MINUTE);
  });

  it(`answers 429 after ${SEARCHES_PER_DAY} searches a day from one IP, so one visitor can't use up the day`, async () => {
    let now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
    for (let i = 0; i < SEARCHES_PER_DAY; i++) {
      // a new minute every five searches, so only the daily window counts
      if (i % SEARCHES_PER_MINUTE === 0) now += 61_000;
      await post({ text: 'ערב' }).expect(200);
    }
    now += 61_000;
    await post({ text: 'ערב' }).expect(429);
    expect(searches.search).toHaveBeenCalledTimes(SEARCHES_PER_DAY);
    clock.mockRestore();
  });

  it('a forged X-Forwarded-For doesn’t reset the count when no proxy is trusted (S24)', async () => {
    for (let i = 0; i <= SEARCHES_PER_MINUTE; i++) {
      const res = await post({ text: 'ערב' }).set(
        'X-Forwarded-For',
        `10.0.0.${i}`,
      );
      expect(res.status).toBe(i < SEARCHES_PER_MINUTE ? 200 : 429);
    }
  });
});
