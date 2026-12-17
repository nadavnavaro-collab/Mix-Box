import {
  AuthErrorCode,
  type AuthResponse,
  type AuthUser,
} from '@mixbox/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { authError } from './auth-errors';
import {
  AuthProvider,
  type ProviderSession,
  type SignOutScope,
} from './auth-provider';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { maskEmail } from './mask-email';
import { toAuthUser } from './to-auth-user';

/** What the controller answers, plus the refresh token that goes only into the cookie. */
export interface AuthSession {
  response: AuthResponse;
  refreshToken: string;
}

/** Register, login, refresh, logout and "who am I", over the provider and our `users`. */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly provider: AuthProvider,
    private readonly users: UsersService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthSession> {
    const session = await this.provider.signUp(dto.email, dto.password);
    try {
      const user = await this.users.create({
        supabaseUserId: session.supabaseUserId,
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        address: dto.address,
      });
      this.logger.log(`Registered ${maskEmail(dto.email)}`);
      return this.answer(session, user);
    } catch (error) {
      // The identity exists in Supabase but not here: undo it, so no
      // identity is left without a business user and a retry can succeed.
      this.logger.error(
        `Local user insert failed for ${maskEmail(dto.email)}; undoing the Supabase identity`,
      );
      await this.provider
        .deleteUser(session.supabaseUserId)
        .catch(() =>
          this.logger.error(
            `Compensating delete failed: Supabase identity ${session.supabaseUserId} has no local user`,
          ),
        );
      throw error;
    }
  }

  /** Every refusal is the same 401, including a local user that is gone. */
  async login(dto: LoginDto): Promise<AuthSession> {
    const session = await this.provider.signIn(dto.email, dto.password);
    const user = await this.users.findBySupabaseId(session.supabaseUserId);
    if (!user) {
      this.logger.warn(
        `Login without a live local user: ${maskEmail(dto.email)}`,
      );
      await this.endQuietly(session);
      throw authError(AuthErrorCode.INVALID_CREDENTIALS);
    }
    return this.answer(session, user);
  }

  /** Supabase rotates the refresh token; the caller replaces the cookie. */
  async refresh(refreshToken: string): Promise<AuthSession> {
    const session = await this.provider.refresh(refreshToken);
    const user = await this.users.findBySupabaseId(session.supabaseUserId);
    if (!user) {
      await this.endQuietly(session);
      throw authError(AuthErrorCode.UNAUTHENTICATED);
    }
    return this.answer(session, user);
  }

  logout(accessToken: string, scope: SignOutScope): Promise<void> {
    return this.provider.signOut(accessToken, scope);
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await this.users.findById(userId);
    if (!user) throw authError(AuthErrorCode.UNAUTHENTICATED);
    return toAuthUser(user);
  }

  private answer(
    session: ProviderSession,
    user: Parameters<typeof toAuthUser>[0],
  ): AuthSession {
    return {
      response: { accessToken: session.accessToken, user: toAuthUser(user) },
      refreshToken: session.refreshToken,
    };
  }

  /** A session opened for a user we don't know is closed again; failing to is not the caller's problem. */
  private async endQuietly(session: ProviderSession): Promise<void> {
    await this.provider
      .signOut(session.accessToken, 'local')
      .catch(() => undefined);
  }
}
