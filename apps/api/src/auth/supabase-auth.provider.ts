import { AuthErrorCode } from '@mixbox/contracts';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createClient,
  isAuthError,
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';
import type { Env } from '../config/env.validation';
import { authError } from './auth-errors';
import {
  AuthProvider,
  type ProviderSession,
  type SignOutScope,
} from './auth-provider';

/** What a failed call looked like, for the mapping and the log; never the message. */
interface Failure {
  status?: number;
  code?: string;
  /** Network failure or a 5xx: Supabase is unavailable, not refusing. */
  unavailable: boolean;
}

type Operation =
  'signUp' | 'signIn' | 'refresh' | 'signOut' | 'createUser' | 'deleteUser';

const EMAIL_TAKEN_CODES = new Set(['email_exists', 'user_already_exists']);

const tooManyRequests = () =>
  new HttpException(
    {
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      message: 'Too many attempts, try again in a minute',
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );

function describe(error: unknown): Failure {
  if (!isAuthError(error)) return { unavailable: true };
  const status = error.status;
  return {
    status,
    code: error.code,
    unavailable:
      isAuthRetryableFetchError(error) ||
      status === undefined ||
      status === 0 ||
      status >= 500,
  };
}

/**
 * The `AuthProvider` on Supabase Auth. Every call builds its own client with
 * no stored session and no auto refresh: the API serves many customers from
 * one process, so a session kept inside a shared client could leak from one
 * request to the next. The publishable key signs the customer's own calls;
 * the secret key only the admin ones.
 */
@Injectable()
export class SupabaseAuthProvider extends AuthProvider {
  private readonly logger = new Logger(SupabaseAuthProvider.name);
  private readonly url: string;
  private readonly publishableKey: string;
  private readonly secretKey: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.url = config.get('SUPABASE_URL', { infer: true });
    this.publishableKey = config.get('SUPABASE_PUBLISHABLE_KEY', {
      infer: true,
    });
    this.secretKey = config.get('SUPABASE_SECRET_KEY', { infer: true });
  }

  async signUp(email: string, password: string): Promise<ProviderSession> {
    const { data, error } = await this.call('signUp', () =>
      this.userClient().auth.signUp({ email, password }),
    );
    if (error) {
      throw this.fail('signUp', error, (f) =>
        f.code && EMAIL_TAKEN_CODES.has(f.code)
          ? authError(AuthErrorCode.EMAIL_TAKEN)
          : new BadRequestException('The email or password was refused'),
      );
    }
    if (!data.session) {
      // Only when "Confirm email" is on in the project, against the spec's
      // setup. Nothing is deleted: with it on, Supabase answers an email that
      // is already registered with that identity too, so the user here may
      // be someone else's account. Fix the setting; the operation is logged.
      this.logger.error(
        'Supabase signUp returned no session; turn off "Confirm email" in Supabase',
      );
      throw authError(AuthErrorCode.AUTH_UNAVAILABLE);
    }
    return toSession(data.session);
  }

  async signIn(email: string, password: string): Promise<ProviderSession> {
    const { data, error } = await this.call('signIn', () =>
      this.userClient().auth.signInWithPassword({ email, password }),
    );
    if (error) {
      throw this.fail('signIn', error, () =>
        authError(AuthErrorCode.INVALID_CREDENTIALS),
      );
    }
    return this.sessionOrUnavailable('signIn', data.session);
  }

  async refresh(refreshToken: string): Promise<ProviderSession> {
    const { data, error } = await this.call('refresh', () =>
      this.userClient().auth.refreshSession({ refresh_token: refreshToken }),
    );
    if (error) {
      throw this.fail('refresh', error, () =>
        authError(AuthErrorCode.UNAUTHENTICATED),
      );
    }
    return this.sessionOrUnavailable('refresh', data.session);
  }

  async signOut(accessToken: string, scope: SignOutScope): Promise<void> {
    const { error } = await this.call('signOut', () =>
      this.adminClient().auth.admin.signOut(accessToken, scope),
    );
    if (!error || isAuthSessionMissingError(error)) return;
    throw this.fail('signOut', error, () =>
      authError(AuthErrorCode.UNAUTHENTICATED),
    );
  }

  async createUser(
    email: string,
    password: string,
  ): Promise<{ supabaseUserId: string }> {
    const { data, error } = await this.call('createUser', () =>
      this.adminClient().auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      }),
    );
    if (error) {
      throw this.fail('createUser', error, (f) =>
        f.code && EMAIL_TAKEN_CODES.has(f.code)
          ? authError(AuthErrorCode.EMAIL_TAKEN)
          : new BadRequestException('The email or password was refused'),
      );
    }
    return { supabaseUserId: data.user.id };
  }

  async deleteUser(supabaseUserId: string): Promise<void> {
    const { error } = await this.call('deleteUser', () =>
      this.adminClient().auth.admin.deleteUser(supabaseUserId),
    );
    if (!error || error.code === 'user_not_found') return;
    throw this.fail('deleteUser', error, () =>
      authError(AuthErrorCode.AUTH_UNAVAILABLE),
    );
  }

  private userClient(): SupabaseClient {
    return this.client(this.publishableKey);
  }

  private adminClient(): SupabaseClient {
    return this.client(this.secretKey);
  }

  private client(key: string): SupabaseClient {
    return createClient(this.url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  /** supabase-js answers most failures as `{ error }`, but may still throw. */
  private async call<T extends { error: unknown }>(
    operation: Operation,
    run: () => Promise<T>,
  ): Promise<T> {
    try {
      return await run();
    } catch (error) {
      throw this.fail(operation, error, () =>
        authError(AuthErrorCode.AUTH_UNAVAILABLE),
      );
    }
  }

  /**
   * Maps a Supabase failure to what the API answers. Unavailable is always a
   * 503 and rate limiting a 429; `refused` decides the rest. Logs only the
   * operation, status and code: the provider's message may echo the email.
   */
  private fail(
    operation: Operation,
    error: unknown,
    refused: (failure: Failure) => HttpException,
  ): HttpException {
    const failure = describe(error);
    this.logger.warn(
      `Supabase ${operation} failed (status ${failure.status ?? 'none'}, code ${failure.code ?? 'none'})`,
    );
    if (failure.unavailable) return authError(AuthErrorCode.AUTH_UNAVAILABLE);
    if (failure.status === HttpStatus.TOO_MANY_REQUESTS)
      return tooManyRequests();
    return refused(failure);
  }

  private sessionOrUnavailable(
    operation: Operation,
    session: Session | null,
  ): ProviderSession {
    if (session) return toSession(session);
    this.logger.error(`Supabase ${operation} returned no session`);
    throw authError(AuthErrorCode.AUTH_UNAVAILABLE);
  }
}

function toSession(session: Session): ProviderSession {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    supabaseUserId: session.user.id,
  };
}
