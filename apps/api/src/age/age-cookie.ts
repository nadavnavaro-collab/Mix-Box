import type { AgeStatus } from '@mixbox/contracts';
import type { CookieOptions } from 'express';
import type { NodeEnv } from '../config/env.validation';

/** The 18+ self-declaration cookie. Not signed: anyone can declare by clicking, so a signature would protect nothing. */
export const AGE_COOKIE = 'mixbox_age';

/** What the cookie holds for each answer; no cookie means not asked yet. */
export const AGE_COOKIE_VALUES = {
  adult: '1',
  minor: '0',
} as const satisfies Record<Exclude<AgeStatus, 'unknown'>, string>;

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * "Yes" is kept for a year. "No" lasts until the browser closes, so a
 * mistaken "no" is asked again on the next visit.
 */
export const ageCookieOptions = (
  nodeEnv: NodeEnv,
  adult: boolean,
): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  ...(adult ? { maxAge: ONE_YEAR_MS } : {}),
  secure: nodeEnv === 'production',
});
