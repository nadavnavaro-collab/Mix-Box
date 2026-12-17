import { type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { ThrottlerOptions } from '@nestjs/throttler';
import { refreshTokenOf } from './refresh-cookie';

const MINUTE = 60_000;

/** The API's own limits (AC2), in front of Supabase's. */
export const AUTH_LIMITS = {
  loginsPerMinutePerIp: { limit: 5, ttl: MINUTE },
  loginsPer15MinutesPerEmail: { limit: 10, ttl: 15 * MINUTE },
  registrationsPerMinutePerIp: { limit: 5, ttl: MINUTE },
  refreshesPerMinutePerIp: { limit: 30, ttl: MINUTE },
} as const;

/** The email of a login body, trimmed and lowercase, so `Dana@` and `dana@` share a budget. */
function emailOf(request: { body?: unknown }): string | null {
  const email = (request.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' && email.trim() !== ''
    ? email.trim().toLowerCase()
    : null;
}

const SKIP_IP_WITHOUT_REFRESH_COOKIE = 'auth:skip-ip-without-refresh-cookie';

/**
 * The route's `ip` limit counts only requests that carry the refresh cookie.
 * A cookieless refresh is a guest's page load: it never reaches Supabase,
 * so it costs nothing and must not lock a browsing guest out (AC3).
 */
export const SkipIpThrottleWithoutRefreshCookie = () =>
  SetMetadata(SKIP_IP_WITHOUT_REFRESH_COOKIE, true);

function isCookielessOnMarkedRoute(context: ExecutionContext): boolean {
  const marked: unknown = Reflect.getMetadata(
    SKIP_IP_WITHOUT_REFRESH_COOKIE,
    context.getHandler(),
  );
  return (
    marked === true &&
    refreshTokenOf(context.switchToHttp().getRequest()) === null
  );
}

/**
 * Two named windows; each route sets its own limits with `@Throttle` and
 * skips the ones it doesn't use with `@SkipThrottle`. `ip` keys on the
 * client IP as Express sees it (`trust proxy`, see configureApp); `email`
 * keys on the login's email and the client IP together, so one client
 * guessing passwords never locks the owner out from another network.
 */
export const AUTH_THROTTLERS: ThrottlerOptions[] = [
  {
    name: 'ip',
    ...AUTH_LIMITS.loginsPerMinutePerIp,
    skipIf: isCookielessOnMarkedRoute,
  },
  {
    name: 'email',
    ...AUTH_LIMITS.loginsPer15MinutesPerEmail,
    getTracker: (request) =>
      `email:${emailOf(request) ?? ''}|ip:${request.ip ?? ''}`,
    skipIf: (context: ExecutionContext) =>
      emailOf(context.switchToHttp().getRequest()) === null,
  },
];
