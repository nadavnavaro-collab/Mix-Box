jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { AuthErrorCode } from '@mixbox/contracts';
import type { HttpException } from '@nestjs/common';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTPayload,
  SignJWT,
} from 'jose';
import { AccessTokenVerifier } from './access-token-verifier';

/**
 * Tokens signed in the test with keys made in the test, checked against a
 * local JWKS: the same `jwtVerify` rules as against Supabase's JWKS, with no
 * network. Covers auth-age-gate AC3, AC4, T3.
 */
const SUPABASE_URL = 'https://project.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const SUB = '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f';

let signingKey: CryptoKey;
let otherKey: CryptoKey;
let verifier: AccessTokenVerifier;

beforeAll(async () => {
  const pair = await generateKeyPair('ES256');
  signingKey = pair.privateKey;
  otherKey = (await generateKeyPair('ES256')).privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'ES256' };
  verifier = new AccessTokenVerifier(
    createLocalJWKSet({ keys: [jwk] }),
    ISSUER,
  );
});

function token(
  claims: JWTPayload = {},
  {
    key = signingKey,
    issuer = ISSUER,
    audience = 'authenticated',
    expires = '15m' as string | number,
  } = {},
) {
  return new SignJWT({ sub: SUB, role: 'authenticated', ...claims })
    .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
    .setIssuedAt()
    .setIssuer(issuer)
    .setAudience(audience)
    .setExpirationTime(expires)
    .sign(key);
}

async function codeOf(promise: Promise<unknown>) {
  const error = (await promise.then(
    () => null,
    (e: unknown) => e,
  )) as HttpException | null;
  return (
    error && {
      status: error.getStatus(),
      code: (error.getResponse() as { code: string }).code,
    }
  );
}

const unauthenticated = { status: 401, code: AuthErrorCode.UNAUTHENTICATED };

describe('AccessTokenVerifier', () => {
  it('accepts a token signed by the project key, and returns its sub', async () => {
    await expect(verifier.verify(await token())).resolves.toEqual({ sub: SUB });
  });

  it('builds the JWKS URL and issuer from SUPABASE_URL', () => {
    expect(AccessTokenVerifier.jwksUrl(SUPABASE_URL).toString()).toBe(
      `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`,
    );
    expect(AccessTokenVerifier.issuer(SUPABASE_URL)).toBe(ISSUER);
  });

  // the only code the web app answers with a refresh
  it('answers 401 TOKEN_EXPIRED for an expired token', async () => {
    const expired = await token(
      {},
      { expires: Math.floor(Date.now() / 1000) - 60 },
    );
    expect(await codeOf(verifier.verify(expired))).toEqual({
      status: 401,
      code: AuthErrorCode.TOKEN_EXPIRED,
    });
  });

  it('answers UNAUTHENTICATED, not TOKEN_EXPIRED, for an expired token signed by another key', async () => {
    const forged = await token(
      {},
      { key: otherKey, expires: Math.floor(Date.now() / 1000) - 60 },
    );
    expect(await codeOf(verifier.verify(forged))).toEqual(unauthenticated);
  });

  it.each<[string, () => Promise<string>]>([
    ['signed by another key', () => token({}, { key: otherKey })],
    [
      'from another issuer',
      () => token({}, { issuer: 'https://evil.example/auth/v1' }),
    ],
    ['for another audience', () => token({}, { audience: 'anon' })],
    ['without a sub', () => token({ sub: undefined })],
    [
      'signed with HS256',
      () =>
        new SignJWT({ sub: SUB })
          .setProtectedHeader({ alg: 'HS256', kid: 'k1' })
          .setIssuer(ISSUER)
          .setAudience('authenticated')
          .setExpirationTime('15m')
          .sign(new TextEncoder().encode('a-shared-secret-of-32-bytes-long!')),
    ],
    [
      'with alg "none"',
      async () => {
        const header = Buffer.from('{"alg":"none"}').toString('base64url');
        const body = Buffer.from(
          JSON.stringify({
            sub: SUB,
            iss: ISSUER,
            aud: 'authenticated',
            exp: Math.floor(Date.now() / 1000) + 900,
          }),
        ).toString('base64url');
        return `${header}.${body}.`;
      },
    ],
    [
      'with a tampered payload',
      async () => {
        const [header, , signature] = (await token()).split('.');
        const body = Buffer.from(
          JSON.stringify({
            sub: 'someone-else',
            iss: ISSUER,
            aud: 'authenticated',
          }),
        ).toString('base64url');
        return `${header}.${body}.${signature}`;
      },
    ],
    ['that is not a JWT', async () => 'not-a-jwt'],
    ['that is empty', async () => ''],
  ])('answers 401 UNAUTHENTICATED for a token %s', async (_, make) => {
    expect(await codeOf(verifier.verify(await make()))).toEqual(
      unauthenticated,
    );
  });

  // PR #52 review: sub must look like a uuid before any database lookup;
  // the check lives here, at the boundary, not in UsersService
  it.each<[string, unknown]>([
    ['empty', ''],
    ['not a uuid', 'not-a-uuid'],
    ['a uuid with a tail', `${SUB}x`],
    ['SQL', "' OR 1=1 --"],
    ['not a string', 42],
  ])(
    'answers 401 UNAUTHENTICATED for a genuine token whose sub is %s',
    async (_, sub) => {
      expect(
        await codeOf(verifier.verify(await token({ sub } as JWTPayload))),
      ).toEqual(unauthenticated);
    },
  );

  it('accepts an uppercase uuid sub', async () => {
    const upper = SUB.toUpperCase();
    await expect(verifier.verify(await token({ sub: upper }))).resolves.toEqual(
      { sub: upper },
    );
  });

  it('answers 401 UNAUTHENTICATED when the key set cannot be fetched', async () => {
    const offline = new AccessTokenVerifier(
      () => Promise.reject(new Error('JWKS unreachable')),
      ISSUER,
    );
    expect(await codeOf(offline.verify(await token()))).toEqual(
      unauthenticated,
    );
  });
});
