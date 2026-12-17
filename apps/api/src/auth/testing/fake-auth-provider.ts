import { randomUUID } from 'node:crypto';
import { AuthErrorCode } from '@mixbox/contracts';
import { authError } from '../auth-errors';
import {
  AuthProvider,
  type ProviderSession,
  type SignOutScope,
} from '../auth-provider';
import type { SignAccessToken } from './test-tokens';

interface Identity {
  id: string;
  email: string;
  password: string;
}

interface SessionRef {
  sub: string;
  sessionId: string;
}

/**
 * Supabase Auth in memory, for unit and integration tests: identities with
 * a unique email, sessions whose refresh token rotates on every use, and
 * sign-out of one session or all of them. Access tokens are real JWTs from
 * `testTokens()`, so `AuthGuard` checks them as it would Supabase's.
 */
export class FakeAuthProvider extends AuthProvider {
  private readonly identities = new Map<string, Identity>();
  /** Live refresh tokens; a used one is gone (rotation, no reuse window). */
  private readonly refreshTokens = new Map<string, SessionRef>();
  private readonly accessTokens = new Map<string, SessionRef>();

  constructor(private readonly sign: SignAccessToken) {
    super();
  }

  async signUp(email: string, password: string): Promise<ProviderSession> {
    const key = email.toLowerCase();
    if (this.identities.has(key)) throw authError(AuthErrorCode.EMAIL_TAKEN);
    const identity = { id: randomUUID(), email: key, password };
    this.identities.set(key, identity);
    return this.startSession(identity.id, randomUUID());
  }

  async signIn(email: string, password: string): Promise<ProviderSession> {
    const identity = this.identities.get(email.toLowerCase());
    if (!identity || identity.password !== password) {
      throw authError(AuthErrorCode.INVALID_CREDENTIALS);
    }
    return this.startSession(identity.id, randomUUID());
  }

  async refresh(refreshToken: string): Promise<ProviderSession> {
    const ref = this.refreshTokens.get(refreshToken);
    if (!ref) throw authError(AuthErrorCode.UNAUTHENTICATED);
    this.refreshTokens.delete(refreshToken);
    return this.startSession(ref.sub, ref.sessionId);
  }

  async signOut(accessToken: string, scope: SignOutScope): Promise<void> {
    const ref = this.accessTokens.get(accessToken);
    if (!ref) return;
    for (const [token, other] of this.refreshTokens) {
      const ends =
        scope === 'global'
          ? other.sub === ref.sub
          : other.sessionId === ref.sessionId;
      if (ends) this.refreshTokens.delete(token);
    }
  }

  async createUser(
    email: string,
    password: string,
  ): Promise<{ supabaseUserId: string }> {
    const key = email.toLowerCase();
    if (this.identities.has(key)) throw authError(AuthErrorCode.EMAIL_TAKEN);
    const identity = { id: randomUUID(), email: key, password };
    this.identities.set(key, identity);
    return { supabaseUserId: identity.id };
  }

  async deleteUser(supabaseUserId: string): Promise<void> {
    for (const [email, identity] of this.identities) {
      if (identity.id === supabaseUserId) this.identities.delete(email);
    }
    for (const [token, ref] of this.refreshTokens) {
      if (ref.sub === supabaseUserId) this.refreshTokens.delete(token);
    }
  }

  /** For assertions: the Supabase id of an email, if the identity exists. */
  identityOf(email: string): string | undefined {
    return this.identities.get(email.toLowerCase())?.id;
  }

  private async startSession(
    sub: string,
    sessionId: string,
  ): Promise<ProviderSession> {
    const accessToken = await this.sign(sub);
    const refreshToken = `refresh-${randomUUID()}`;
    this.refreshTokens.set(refreshToken, { sub, sessionId });
    this.accessTokens.set(accessToken, { sub, sessionId });
    return { accessToken, refreshToken, supabaseUserId: sub };
  }
}
