import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { AgeController } from './age.controller';

describe('AgeController', () => {
  let app: NestExpressApplication;

  let nodeEnv = 'development';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AgeController],
      providers: [{ provide: ConfigService, useValue: { get: () => nodeEnv } }],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  const ageStatus = (cookie?: string) => {
    const req = request(app.getHttpServer()).get('/age-declaration');
    return (cookie ? req.set('Cookie', cookie) : req).expect(200);
  };
  const answer = (body: object) =>
    request(app.getHttpServer()).post('/age-declaration').send(body);

  it('marks the answer private, since it differs per cookie for the same URL', async () => {
    expect((await ageStatus()).headers['cache-control']).toBe('private');
  });

  it('reports "unknown" until the visitor answers', async () => {
    expect((await ageStatus()).body).toEqual({ age: 'unknown' });
  });

  it.each([
    ['mixbox_age=1', 'adult'],
    ['mixbox_age=0', 'minor'],
    ['mixbox_age=yes', 'unknown'],
  ])('reads the cookie %s as %s', async (cookie, expected) => {
    expect((await ageStatus(cookie)).body).toEqual({ age: expected });
  });

  it('keeps a "yes" for a year in an httpOnly, SameSite=Lax cookie', async () => {
    const res = await answer({ adult: true }).expect(200);
    expect(res.body).toEqual({ age: 'adult' });
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/^mixbox_age=1;/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=31536000');
  });

  it('keeps a "no" only until the browser closes', async () => {
    const res = await answer({ adult: false }).expect(200);
    expect(res.body).toEqual({ age: 'minor' });
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/^mixbox_age=0;/);
    expect(cookie).not.toContain('Max-Age');
    expect(cookie).not.toContain('Expires');
  });

  it('marks the cookie Secure in production', async () => {
    nodeEnv = 'production';
    const res = await answer({ adult: true }).expect(200);
    nodeEnv = 'development';
    expect(String(res.headers['set-cookie'])).toContain('Secure');
  });

  it.each([{}, { adult: 'yes' }, { adult: true, extra: 1 }])(
    'rejects an invalid answer %j with 400',
    async (body) => {
      await answer(body).expect(400);
    },
  );
});
