jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { randomUUID } from 'node:crypto';
import { AuthErrorCode, MAX_SHOWN_LINES } from '@mixbox/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app/configure-app';
import { AccessTokenVerifier } from '../auth/access-token-verifier';
import { AuthGuard } from '../auth/auth.guard';
import { InMemoryUsers } from '../auth/testing/in-memory-users';
import { type SignAccessToken, testTokens } from '../auth/testing/test-tokens';
import { THROTTLERS } from '../common/throttle';
import { UsersService } from '../users/users.service';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';

let verifier: AccessTokenVerifier;
let sign: SignAccessToken;
beforeAll(async () => {
  ({ verifier, sign } = await testTokens());
});

let app: NestExpressApplication;
let users: InMemoryUsers;
const checkout = { validate: jest.fn() };
const ANSWER = { canCheckout: true };

beforeEach(async () => {
  checkout.validate.mockReset().mockResolvedValue(ANSWER);
  users = new InMemoryUsers();
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(THROTTLERS)],
    controllers: [CheckoutController],
    providers: [
      AuthGuard,
      { provide: CheckoutService, useValue: checkout },
      { provide: UsersService, useValue: users },
      { provide: AccessTokenVerifier, useValue: verifier },
    ],
  }).compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  app.setGlobalPrefix('api');
  configureApp(app);
  await app.init();
});

afterEach(() => app.close());

async function customer() {
  const supabaseUserId = randomUUID();
  const user = await users.create({
    supabaseUserId,
    email: 'dana@example.com',
    firstName: 'דנה',
    lastName: 'לוי',
  });
  return { userId: user.id, bearer: `Bearer ${await sign(supabaseUserId)}` };
}

const validate = (body: object, bearer?: string) => {
  const req = request(app.getHttpServer()).post('/api/checkout/validate');
  return (bearer ? req.set('Authorization', bearer) : req).send(body);
};

const shown = { shownTotal: 2400, shownLines: [{ id: 'item:7', price: 2400 }] };

describe('POST /api/checkout/validate (checkout-order-history AC2, AC3, T4)', () => {
  it('needs a logged-in customer (S22: an expired session is a 401 the web app refreshes)', async () => {
    const res = await validate(shown).expect(401);
    expect(res.body.code).toBe(AuthErrorCode.UNAUTHENTICATED);
    expect(checkout.validate).not.toHaveBeenCalled();
  });

  it('reviews the customer’s own cart with this browser’s age answer, uncached', async () => {
    const { userId, bearer } = await customer();
    const res = await validate(shown, bearer)
      .set('Cookie', 'mixbox_age=1')
      .expect(200);
    expect(res.body).toEqual(ANSWER);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(checkout.validate).toHaveBeenCalledWith(
      userId,
      { age: 'adult' },
      shown,
    );
  });

  it.each([
    ['no shown total', { shownLines: [] }],
    ['a negative total', { shownTotal: -1, shownLines: [] }],
    ['a fractional total', { shownTotal: 1.5, shownLines: [] }],
    ['no shown lines', { shownTotal: 0 }],
    [
      'a malformed line id',
      { shownTotal: 0, shownLines: [{ id: 'line:1', price: 1 }] },
    ],
    [
      'a line without a price',
      { shownTotal: 0, shownLines: [{ id: 'box:1' }] },
    ],
    [
      'too many lines',
      {
        shownTotal: 0,
        shownLines: Array.from({ length: MAX_SHOWN_LINES + 1 }, (_, i) => ({
          id: `item:${i + 1}`,
          price: 1,
        })),
      },
    ],
    ['an unknown field', { ...shown, userId: 'someone-else' }],
  ])('refuses %s with a 400', async (_, body) => {
    const { bearer } = await customer();
    await validate(body, bearer).expect(400);
    expect(checkout.validate).not.toHaveBeenCalled();
  });
});
