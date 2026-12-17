import type { AuthResponse, AuthUser } from '@mixbox/contracts';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Logger,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  CART_COOKIE,
  cartTokenOf,
  clearCartCookieOptions,
  hashCartToken,
} from '../cart/cart-cookie';
import { CartService } from '../cart/cart.service';
import type { Env } from '../config/env.validation';
import { AuthGuard, type RequestUser } from './auth.guard';
import type { SignOutScope } from './auth-provider';
import { AuthService, type AuthSession } from './auth.service';
import {
  AUTH_LIMITS,
  SkipIpThrottleWithoutRefreshCookie,
} from './auth-throttling';
import { AccessToken, CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JsonOnlyGuard } from './json-only.guard';
import {
  clearRefreshCookieOptions,
  REFRESH_COOKIE,
  refreshCookieOptions,
  refreshTokenOf,
} from './refresh-cookie';
import { SameOriginGuard } from './same-origin.guard';

const NO_THROTTLE = { ip: true, email: true };

/**
 * `/api/auth`: the only door to Supabase Auth. The access token travels in
 * the body (the web app keeps it in memory), the refresh token only in the
 * httpOnly cookie. Nothing here reads or sets the `mixbox_age` cookie.
 */
@Controller('auth')
@UseGuards(JsonOnlyGuard, ThrottlerGuard)
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
    private readonly carts: CartService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @Throttle({ ip: AUTH_LIMITS.registrationsPerMinutePerIp })
  @SkipThrottle({ email: true })
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    return this.signedIn(response, await this.auth.register(dto), request);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Throttle({
    ip: AUTH_LIMITS.loginsPerMinutePerIp,
    email: AUTH_LIMITS.loginsPer15MinutesPerEmail,
  })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    return this.signedIn(response, await this.auth.login(dto), request);
  }

  /**
   * No cookie is a guest: 204 with no body ("no session", not an error), and
   * the request is not counted by the limit. A refused token clears the
   * cookie (the customer is logged out); Supabase being down leaves it, so a
   * later refresh can still work.
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(SameOriginGuard)
  @Throttle({ ip: AUTH_LIMITS.refreshesPerMinutePerIp })
  @SkipIpThrottleWithoutRefreshCookie()
  @SkipThrottle({ email: true })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse | undefined> {
    const token = refreshTokenOf(request);
    if (token === null) {
      response.status(HttpStatus.NO_CONTENT);
      return undefined;
    }
    try {
      return await this.signedIn(response, await this.auth.refresh(token));
    } catch (error) {
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.UNAUTHORIZED
      ) {
        this.clearCookie(response);
      }
      throw error;
    }
  }

  /** This device. The access token is needed because Supabase's signOut takes it. */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SameOriginGuard, AuthGuard)
  @SkipThrottle(NO_THROTTLE)
  logout(
    @AccessToken() accessToken: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.signOut(accessToken, 'local', response);
  }

  /** Every device. Access tokens already issued live until they expire (at most 15 minutes). */
  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SameOriginGuard, AuthGuard)
  @SkipThrottle(NO_THROTTLE)
  logoutAll(
    @AccessToken() accessToken: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.signOut(accessToken, 'global', response);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthGuard)
  @SkipThrottle(NO_THROTTLE)
  me(@CurrentUser() user: RequestUser): Promise<AuthUser> {
    return this.auth.me(user.id);
  }

  /**
   * Sets the refresh cookie. Given the login's or registration's `request`,
   * also joins its guest cart into the customer's (a refresh never does).
   */
  private async signedIn(
    response: Response,
    session: AuthSession,
    request?: Request,
  ): Promise<AuthResponse> {
    if (request) {
      await this.mergeGuestCart(request, response, session.response.user.id);
    }
    response.cookie(
      REFRESH_COOKIE,
      session.refreshToken,
      refreshCookieOptions(this.config.get('APP_ORIGIN', { infer: true })),
    );
    return session.response;
  }

  /**
   * A failed merge never fails the login: it is logged (the user id and the
   * error's kind only — a database message may quote the token's hash), and
   * the guest cart and its cookie stay for another try.
   */
  private async mergeGuestCart(
    request: Request,
    response: Response,
    userId: string,
  ): Promise<void> {
    const token = cartTokenOf(request);
    if (token === null) return;
    try {
      await this.carts.mergeGuestCart(userId, hashCartToken(token));
    } catch (error) {
      const kind = error instanceof Error ? error.name : typeof error;
      this.logger.error(`Guest cart merge failed for user ${userId}: ${kind}`);
      return;
    }
    response.clearCookie(
      CART_COOKIE,
      clearCartCookieOptions(this.config.get('APP_ORIGIN', { infer: true })),
    );
  }

  /** The cookie leaves this browser even if Supabase fails; the failure is still reported. */
  private async signOut(
    accessToken: string,
    scope: SignOutScope,
    response: Response,
  ): Promise<void> {
    try {
      await this.auth.logout(accessToken, scope);
    } finally {
      this.clearCookie(response);
    }
  }

  /** Same path as when set, or the browser keeps the cookie. */
  private clearCookie(response: Response): void {
    response.clearCookie(
      REFRESH_COOKIE,
      clearRefreshCookieOptions(this.config.get('APP_ORIGIN', { infer: true })),
    );
  }
}
