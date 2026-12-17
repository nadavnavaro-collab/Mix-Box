import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from '../app/configure-app';
import { BoxesController } from './boxes.controller';
import { BoxesService } from './boxes.service';

/** HTTP tests of the boxes controller with the service mocked. */
describe('boxes controller', () => {
  let app: NestExpressApplication;
  const boxes = {
    listBoxes: jest.fn().mockResolvedValue([{ urlName: 'pre-game' }]),
    getBox: jest.fn().mockResolvedValue({ urlName: 'pre-game' }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BoxesController],
      providers: [{ provide: BoxesService, useValue: boxes }],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  it('GET /boxes lists the boxes, private since prices depend on the age cookie', async () => {
    const res = await request(app.getHttpServer()).get('/boxes').expect(200);
    expect(res.headers['cache-control']).toBe('private');
    expect(res.body).toEqual([{ urlName: 'pre-game' }]);
    expect(boxes.listBoxes).toHaveBeenCalledWith({ age: 'unknown' });
  });

  it('GET /boxes/:urlName passes the viewer and the participants as a number', async () => {
    await request(app.getHttpServer())
      .get('/boxes/pre-game?participants=7')
      .set('Cookie', 'mixbox_age=1')
      .expect(200);
    expect(boxes.getBox).toHaveBeenCalledWith({ age: 'adult' }, 'pre-game', 7);
  });

  it('leaves the count to the service when none is asked', async () => {
    await request(app.getHttpServer()).get('/boxes/pre-game').expect(200);
    expect(boxes.getBox).toHaveBeenCalledWith(
      { age: 'unknown' },
      'pre-game',
      undefined,
    );
  });

  it.each([
    ['fewer than 2 participants', '/boxes/pre-game?participants=1'],
    ['a fraction', '/boxes/pre-game?participants=2.5'],
    ['not a number', '/boxes/pre-game?participants=abc'],
    ['an unknown parameter', '/boxes/pre-game?people=4'],
    ['a malformed url name', '/boxes/Bad_Name'],
  ])('refuses %s with 400', async (_case, url) => {
    await request(app.getHttpServer()).get(url).expect(400);
    expect(boxes.getBox).not.toHaveBeenCalled();
  });

  it('passes the service’s 404 through', async () => {
    boxes.getBox.mockRejectedValueOnce(new NotFoundException());
    await request(app.getHttpServer()).get('/boxes/nope').expect(404);
  });
});
