import type { AgeStatus } from '@mixbox/contracts';
import type { Request } from 'express';
import { AGE_COOKIE, AGE_COOKIE_VALUES } from './age-cookie';

/**
 * Who is asking, as far as the catalog cares. Built only here, so when login
 * arrives (a user id, a stored `ageDeclaredAt`) nothing else changes.
 */
export interface Viewer {
  /** The answer to "are you 18 or older?" (the self-declaration cookie). */
  age: AgeStatus;
}

/** Only a "yes" shows alcohol; no answer is treated like "no". */
export const isAdult = (viewer: Viewer) => viewer.age === 'adult';

/** The answer the cookie holds; any other value, or none, means not asked yet. */
function ageFromCookie(value: unknown): AgeStatus {
  switch (value) {
    case AGE_COOKIE_VALUES.adult:
      return 'adult';
    case AGE_COOKIE_VALUES.minor:
      return 'minor';
    default:
      return 'unknown';
  }
}

export function viewerFrom(request: Pick<Request, 'cookies'>): Viewer {
  return { age: ageFromCookie(request.cookies?.[AGE_COOKIE]) };
}
