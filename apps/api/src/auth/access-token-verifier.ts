import { AuthErrorCode } from '@mixbox/contracts';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { authError } from './auth-errors';

/** What the API takes from a verified access token: only who it is. */
export interface VerifiedToken {
  /** The Supabase user id, `users.supabaseUserId`. */
  sub: string;
}

/** Supabase's audience for a signed-in user's token. */
const AUDIENCE = 'authenticated';

/**
 * Supabase user ids are uuids. Checked here, at the boundary, so a malformed
 * `sub` never reaches `users.supabaseUserId` (Postgres would refuse it with a
 * 500); UsersService itself does no validation.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Checks a Supabase access token locally, without calling Supabase: the
 * ES256 signature against the project's JWKS, then `iss`, `aud` and `exp`.
 * `sub` must be a uuid. The token's role and metadata are ignored; the role
 * comes from our table.
 */
export class AccessTokenVerifier {
  constructor(
    private readonly keys: JWTVerifyGetKey,
    private readonly expectedIssuer: string,
  ) {}

  static issuer(supabaseUrl: string): string {
    return `${supabaseUrl}/auth/v1`;
  }

  static jwksUrl(supabaseUrl: string): URL {
    return new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`);
  }

  /** The verifier for the project; `createRemoteJWKSet` fetches the keys once and caches them. */
  static forSupabase(supabaseUrl: string): AccessTokenVerifier {
    return new AccessTokenVerifier(
      createRemoteJWKSet(AccessTokenVerifier.jwksUrl(supabaseUrl)),
      AccessTokenVerifier.issuer(supabaseUrl),
    );
  }

  /** `TOKEN_EXPIRED` only for a genuine token past its `exp`; anything else is `UNAUTHENTICATED`. */
  async verify(token: string): Promise<VerifiedToken> {
    let sub: unknown;
    try {
      const { payload } = await jwtVerify(token, this.keys, {
        algorithms: ['ES256'],
        issuer: this.expectedIssuer,
        audience: AUDIENCE,
        requiredClaims: ['sub', 'exp'],
      });
      sub = payload.sub;
    } catch (error) {
      throw authError(
        (error as { code?: unknown }).code === 'ERR_JWT_EXPIRED'
          ? AuthErrorCode.TOKEN_EXPIRED
          : AuthErrorCode.UNAUTHENTICATED,
      );
    }
    if (typeof sub !== 'string' || !UUID.test(sub)) {
      throw authError(AuthErrorCode.UNAUTHENTICATED);
    }
    return { sub };
  }
}
