import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from './configure-app';

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return { ok: true };
  }

  @Get('ip')
  ip(@Req() req: Request) {
    return { ip: req.ip };
  }
}

async function start(options?: Parameters<typeof configureApp>[1]) {
  const moduleRef = await Test.createTestingModule({
    controllers: [PingController],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app, options);
  await app.init();
  return app;
}

// covers auth-age-gate AC8, T7: helmet's security headers on every answer
describe('configureApp', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PingController],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('sets the security headers and hides the framework', async () => {
    const res = await request(app.getHttpServer()).get('/ping').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['strict-transport-security']).toMatch(/max-age=/);
    expect(res.headers['content-security-policy']).toMatch(
      /default-src 'self'/,
    );
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

// covers auth-age-gate AC2, T12 (security review): the throttles key on req.ip
describe('configureApp trust proxy', () => {
  const ipFor = async (app: NestExpressApplication) => {
    const res = await request(app.getHttpServer())
      .get('/ping/ip')
      .set('X-Forwarded-For', '203.0.113.7')
      .expect(200);
    return res.body.ip as string;
  };

  it.each([
    ['no options', undefined],
    ['trustProxy 0', { trustProxy: 0 }],
  ])('ignores a forged X-Forwarded-For with %s', async (_, options) => {
    const app = await start(options);
    try {
      expect(await ipFor(app)).not.toBe('203.0.113.7');
    } finally {
      await app.close();
    }
  });

  it('reads the client IP from the trusted proxy hops', async () => {
    const app = await start({ trustProxy: 1 });
    try {
      expect(await ipFor(app)).toBe('203.0.113.7');
    } finally {
      await app.close();
    }
  });
});
