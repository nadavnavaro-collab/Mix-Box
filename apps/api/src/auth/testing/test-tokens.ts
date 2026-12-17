import { randomUUID } from 'node:crypto';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { AccessTokenVerifier } from '../access-token-verifier';

export const TEST_SUPABASE_URL = 'https://project.supabase.co';

/** Signs Supabase-shaped access tokens for a `sub`; `expires` as jose takes it. */
export type SignAccessToken = (
  sub: string,
  expires?: string | number,
) => Promise<string>;

/**
 * A key pair made for the test, a verifier that trusts only it (a local
 * JWKS, no network), and a signer for Supabase-shaped access tokens.
 * Specs that use it map `jose` with `testing/native-module`.
 */
export async function testTokens(): Promise<{
  verifier: AccessTokenVerifier;
  sign: SignAccessToken;
}> {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'ES256' };
  const verifier = new AccessTokenVerifier(
    createLocalJWKSet({ keys: [jwk] }),
    AccessTokenVerifier.issuer(TEST_SUPABASE_URL),
  );
  const sign: SignAccessToken = (sub, expires = '15m') =>
    new SignJWT({ sub, role: 'authenticated', session_id: randomUUID() })
      .setProtectedHeader({ alg: 'ES256', kid: 'test' })
      .setIssuer(AccessTokenVerifier.issuer(TEST_SUPABASE_URL))
      .setAudience('authenticated')
      .setIssuedAt()
      .setJti(randomUUID())
      .setExpirationTime(expires)
      .sign(privateKey);
  return { verifier, sign };
}
