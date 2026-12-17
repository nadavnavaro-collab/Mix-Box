import type { CookieOptions } from 'express';

/** Supabase's refresh token. httpOnly, so no script on the page can read it. */
export const REFRESH_COOKIE = 'mixbox_refresh';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Mirrors `ageCookieOptions`. Sent only to `/api/auth` (refresh and logout
 * are the only readers), never to a subdomain (no `domain`). Each refresh
 * sets it again with a fresh 30 days, so 30 days without a visit logs the
 * customer out. Clearing must pass the same path, or the browser keeps it.
 * Secure whenever the web app is on https (`APP_ORIGIN`), so a missing or
 * wrong NODE_ENV can't send the token over plain http.
 */
export const refreshCookieOptions = (appOrigin: string): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/api/auth',
  maxAge: THIRTY_DAYS_MS,
  secure: /^https:\/\//i.test(appOrigin),
});

/** For `clearCookie`: the same path and flags, without the lifetime the clearing replaces. */
export const clearRefreshCookieOptions = (appOrigin: string): CookieOptions => {
  const options = refreshCookieOptions(appOrigin);
  delete options.maxAge;
  return options;
};

/**
 * The refresh token the browser sent, or null when there is none (a guest).
 * An empty or malformed cookie counts as none.
 */
export function refreshTokenOf(request: { cookies?: unknown }): string | null {
  const token: unknown = (
    request.cookies as Record<string, unknown> | undefined
  )?.[REFRESH_COOKIE];
  return typeof token === 'string' && token !== '' ? token : null;
}
