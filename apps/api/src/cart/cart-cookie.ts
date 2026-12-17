import { createHash, randomBytes } from 'node:crypto';
import { GUEST_CART_DAYS } from '@mixbox/contracts';
import type { CookieOptions } from 'express';

/** The guest's cart key. httpOnly, so no script on the page can read it. */
export const CART_COOKIE = 'mixbox_cart';

const TOKEN_BYTES = 32;
/** base64url of 32 bytes, unpadded. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const newCartToken = () =>
  randomBytes(TOKEN_BYTES).toString('base64url');

/**
 * What the cart table keeps instead of the token. A plain SHA-256 is enough:
 * the token is 256 random bits, so there is nothing to guess or salt.
 */
export const hashCartToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * Mirrors `refreshCookieOptions`, but sent to all of `/api`: every cart
 * endpoint reads it, and the auth routes read it to merge at login. Set
 * again on every guest write, so it lives as long as the cart does.
 */
export const cartCookieOptions = (appOrigin: string): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/api',
  maxAge: GUEST_CART_DAYS * 24 * 60 * 60 * 1000,
  secure: /^https:\/\//i.test(appOrigin),
});

/** For `clearCookie`: the same path and flags, or the browser keeps the cookie. */
export const clearCartCookieOptions = (appOrigin: string): CookieOptions => {
  const options = cartCookieOptions(appOrigin);
  delete options.maxAge;
  return options;
};

/**
 * The guest token the browser sent, or null. Anything not shaped like a token
 * we issued counts as none, so it never reaches a query.
 */
export function cartTokenOf(request: { cookies?: unknown }): string | null {
  const token: unknown = (
    request.cookies as Record<string, unknown> | undefined
  )?.[CART_COOKIE];
  return typeof token === 'string' && TOKEN_PATTERN.test(token) ? token : null;
}
