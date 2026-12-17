import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { QuestionnaireController } from './questionnaire.controller';
import { QuestionnaireService } from './questionnaire.service';

/** HTTP tests of the questionnaire with the service mocked. */
describe('questionnaire controller', () => {
  let app: NestExpressApplication;
  const questionnaire = {
    listEventTypes: jest.fn().mockResolvedValue([{ urlName: 'chill' }]),
    recommend: jest
      .fn()
      .mockResolvedValue({ box: { urlName: 'chill' }, alternative: null }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [QuestionnaireController],
      providers: [{ provide: QuestionnaireService, useValue: questionnaire }],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  it('GET /event-types lists the choices, for guests too', async () => {
    const res = await request(app.getHttpServer())
      .get('/event-types')
      .expect(200);
    expect(res.body).toEqual([{ urlName: 'chill' }]);
  });

  it('GET /recommendation passes the viewer and the count as a number, and is private', async () => {
    const res = await request(app.getHttpServer())
      .get('/recommendation?eventType=chill&participants=9')
      .set('Cookie', 'mixbox_age=1')
      .expect(200);
    expect(res.headers['cache-control']).toBe('private');
    expect(questionnaire.recommend).toHaveBeenCalledWith(
      { age: 'adult' },
      'chill',
      9,
    );
  });

  it('leaves the count to the box when none is given', async () => {
    await request(app.getHttpServer())
      .get('/recommendation?eventType=date-night')
      .expect(200);
    expect(questionnaire.recommend).toHaveBeenCalledWith(
      { age: 'unknown' },
      'date-night',
      undefined,
    );
  });

  it.each([
    ['no event type', '/recommendation'],
    ['a malformed event type', '/recommendation?eventType=Date%20Night'],
    [
      'fewer than 2 participants',
      '/recommendation?eventType=chill&participants=1',
    ],
    ['a fraction', '/recommendation?eventType=chill&participants=2.5'],
    ['an unknown parameter', '/recommendation?eventType=chill&budget=300'],
  ])('refuses %s with 400', async (_case, url) => {
    await request(app.getHttpServer()).get(url).expect(400);
    expect(questionnaire.recommend).not.toHaveBeenCalled();
  });

  it('passes the service’s 404 through', async () => {
    questionnaire.recommend.mockRejectedValueOnce(new NotFoundException());
    await request(app.getHttpServer())
      .get('/recommendation?eventType=wedding')
      .expect(404);
  });
});
