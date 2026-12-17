import { MAX_BOX_LINES } from '@mixbox/contracts';
import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { BoxQuoteController } from './box-quote.controller';
import { BoxQuoteService } from './box-quote.service';

/** HTTP tests of the quote endpoint with the service mocked. */
describe('box-quote controller', () => {
  let app: NestExpressApplication;
  const quotes = { quote: jest.fn().mockResolvedValue({ regularTotal: 890 }) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BoxQuoteController],
      providers: [{ provide: BoxQuoteService, useValue: quotes }],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const post = (body: object, cookie?: string) => {
    const req = request(app.getHttpServer()).post('/box-quote').send(body);
    return cookie ? req.set('Cookie', cookie) : req;
  };

  it('answers 200 with the quote, private since it depends on the age cookie', async () => {
    const res = await post(
      { boxUrlName: 'pre-game', lines: [{ variantId: 10, packages: 2 }] },
      'mixbox_age=1',
    ).expect(200);
    expect(res.body).toEqual({ regularTotal: 890 });
    expect(res.headers['cache-control']).toBe('private');
    expect(quotes.quote).toHaveBeenCalledWith(
      { age: 'adult' },
      { boxUrlName: 'pre-game', lines: [{ variantId: 10, packages: 2 }] },
    );
  });

  it('takes an empty box', async () => {
    await post({ lines: [] }).expect(200);
    expect(quotes.quote).toHaveBeenCalledWith(
      { age: 'unknown' },
      { lines: [] },
    );
  });

  const many = Array.from({ length: MAX_BOX_LINES + 1 }, (_, i) => ({
    variantId: i + 1,
    packages: 1,
  }));

  it.each([
    ['no lines', {}],
    ['zero packages', { lines: [{ variantId: 10, packages: 0 }] }],
    ['a fraction of a package', { lines: [{ variantId: 10, packages: 1.5 }] }],
    [
      'a size id that is not a number',
      { lines: [{ variantId: 'cola', packages: 1 }] },
    ],
    [
      'an unknown field on a line',
      { lines: [{ variantId: 10, packages: 1, price: 1 }] },
    ],
    ['an unknown field', { lines: [], discount: 50 }],
    ['a malformed box name', { boxUrlName: 'Pre Game', lines: [] }],
    [`more than ${MAX_BOX_LINES} lines`, { lines: many }],
  ])('refuses %s with 400', async (_case, body) => {
    await post(body).expect(400);
    expect(quotes.quote).not.toHaveBeenCalled();
  });

  it('passes the service’s 400 through, naming the line', async () => {
    quotes.quote.mockRejectedValueOnce(
      new BadRequestException('lines[0]: only 2 of size 40 in stock'),
    );
    const res = await post({ lines: [{ variantId: 40, packages: 3 }] }).expect(
      400,
    );
    expect(res.body.message).toBe('lines[0]: only 2 of size 40 in stock');
  });
});
