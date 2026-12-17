jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { AuthErrorCode, UserRole } from '@mixbox/contracts';
import { ConfigModule } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { configureApp } from '../app/configure-app';
import { typeOrmOptions } from '../database/typeorm-options';
import { prepareTestDatabase, testDatabaseUrl } from '../testing/test-database';
import { User } from '../users/user.entity';
import { AccessTokenVerifier } from './access-token-verifier';
import { AuthModule } from './auth.module';
import { AuthProvider } from './auth-provider';
import { FakeAuthProvider } from './testing/fake-auth-provider';
import { testTokens } from './testing/test-tokens';

/**
 * The real AuthModule on Postgres, under the `/api` prefix as in main.ts;
 * only Supabase is a fake (and its JWKS a local one).
 * Covers auth-age-gate AC1, AC3, AC4, AC6, AC10, T4–T6.
 */
const APP_ORIGIN = 'http://localhost:4200';

let db: DataSource;
let app: NestExpressApplication;
let provider: FakeAuthProvider;

beforeAll(async () => {
  db = await prepareTestDatabase();
  const { verifier, sign } = await testTokens();
  provider = new FakeAuthProvider(sign);

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ NODE_ENV: 'test', APP_ORIGIN })],
      }),
      TypeOrmModule.forRoot(
        typeOrmOptions({ DATABASE_URL: testDatabaseUrl() }),
      ),
      AuthModule,
    ],
  })
    .overrideProvider(AuthProvider)
    .useValue(provider)
    .overrideProvider(AccessTokenVerifier)
    .useValue(verifier)
    .compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  app.setGlobalPrefix('api');
  configureApp(app);
  await app.init();
}, 60_000);

afterAll(async () => {
  await app?.close();
  await db?.destroy();
});

const http = () => request(app.getHttpServer());
const cookieOf = (res: request.Response) =>
  ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((line) => line.startsWith('mixbox_refresh='))
    ?.split(';')[0] ?? '';

const registration = {
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'Dana.Int@Example.com',
  password: 'correct horse',
  confirmPassword: 'correct horse',
  phone: '052-1234567',
  address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' },
};

describe('auth on Postgres', () => {
  let accessToken: string;
  let cookie: string;

  it('register stores the customer and logs them in', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send(registration)
      .expect(201);
    accessToken = res.body.accessToken;
    cookie = cookieOf(res);
    expect(cookie).toMatch(/^mixbox_refresh=/);

    const row = await db.manager.findOneByOrFail(User, {
      id: res.body.user.id,
    });
    expect(row).toMatchObject({
      supabaseUserId: provider.identityOf('dana.int@example.com'),
      email: 'dana.int@example.com',
      role: UserRole.CUSTOMER,
      phone: '0521234567',
      city: 'חיפה',
      street: 'הנביאים',
      buildingNumber: '12א',
      deletedAt: null,
    });
  });

  it('a second sign-up with the email is 409 and adds no row', async () => {
    const before = await db.manager.count(User);
    const res = await http()
      .post('/api/auth/register')
      .send({ ...registration, email: 'dana.int@example.com' })
      .expect(409);
    expect(res.body.code).toBe(AuthErrorCode.EMAIL_TAKEN);
    expect(await db.manager.count(User)).toBe(before);
  });

  it('me returns the user from our table', async () => {
    const res = await http()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(res.body).toMatchObject({
      email: 'dana.int@example.com',
      role: UserRole.CUSTOMER,
    });
  });

  it('refresh replaces the cookie', async () => {
    const res = await http()
      .post('/api/auth/refresh')
      .set('Origin', APP_ORIGIN)
      .set('Cookie', cookie)
      .send({})
      .expect(200);
    expect(cookieOf(res)).not.toBe(cookie);
    cookie = cookieOf(res);
    accessToken = res.body.accessToken;
  });

  // covers AC3: a guest's page load (no cookie) is 204, never counted by the refresh limit
  it('a guest refresh is 204 with no body, also past the refresh limit', async () => {
    for (let i = 0; i < 40; i++) {
      const res = await http()
        .post('/api/auth/refresh')
        .set('Origin', APP_ORIGIN)
        .send({})
        .expect(204);
      expect(res.text).toBe('');
    }
  });

  it('logout ends the session, so the refresh token no longer works', async () => {
    await http()
      .post('/api/auth/logout')
      .set('Origin', APP_ORIGIN)
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', cookie)
      .send({})
      .expect(204);
    const res = await http()
      .post('/api/auth/refresh')
      .set('Origin', APP_ORIGIN)
      .set('Cookie', cookie)
      .send({})
      .expect(401);
    expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
  });

  // covers AC6: a soft-deleted user is unknown to login and the guard
  it('a soft-deleted user can no longer use the API or log in', async () => {
    const login = await http()
      .post('/api/auth/login')
      .send({ email: 'dana.int@example.com', password: 'correct horse' })
      .expect(200);
    await db.manager.softDelete(User, { id: login.body.user.id });

    const me = await http()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(401);
    expect(me.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);

    const again = await http()
      .post('/api/auth/login')
      .send({ email: 'dana.int@example.com', password: 'correct horse' })
      .expect(401);
    expect(again.body.code).toBe(AuthErrorCode.INVALID_CREDENTIALS);
  });
});
