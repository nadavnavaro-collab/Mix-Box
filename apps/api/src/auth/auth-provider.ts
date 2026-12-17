/** What the provider hands back after sign-up, sign-in or refresh. */
export interface ProviderSession {
  accessToken: string;
  refreshToken: string;
  /** The identity's id at the provider: `users.supabaseUserId`. */
  supabaseUserId: string;
}

/** `local` ends this device's session; `global` ends every session of the user. */
export type SignOutScope = 'local' | 'global';

/**
 * The port to the identity provider (Supabase Auth). Services and guards
 * depend on this, so their tests use a fake and never reach the network.
 *
 * Every method throws an `HttpException` carrying an `AuthErrorCode`
 * (`auth-errors.ts`): the provider's own errors never travel further.
 */
export abstract class AuthProvider {
  /** Creates the identity and signs it in (email confirmation is off). `EMAIL_TAKEN` when it exists. */
  abstract signUp(email: string, password: string): Promise<ProviderSession>;
  /** `INVALID_CREDENTIALS` for every refusal. */
  abstract signIn(email: string, password: string): Promise<ProviderSession>;
  /** Rotates the refresh token. `UNAUTHENTICATED` when the provider refuses it. */
  abstract refresh(refreshToken: string): Promise<ProviderSession>;
  /** Ends the session of this access token, or all of the user's; already ended is fine. */
  abstract signOut(accessToken: string, scope: SignOutScope): Promise<void>;
  /** Admin: a confirmed identity (`seed:admin`). `EMAIL_TAKEN` when it exists. */
  abstract createUser(
    email: string,
    password: string,
  ): Promise<{ supabaseUserId: string }>;
  /** Admin: removes the identity; already gone is fine. */
  abstract deleteUser(supabaseUserId: string): Promise<void>;
}
