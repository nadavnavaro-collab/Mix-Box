import { ApiError } from '../../lib/api-client';

/** What went wrong on the server, as the customer is told it. */
export type AuthFailure =
  | 'invalid-credentials'
  | 'email-taken'
  | 'too-many'
  | 'unavailable'
  | 'invalid'
  | 'unexpected';

/**
 * Login and register errors as one failure. Every login 401 reads the same,
 * so the form never tells which of email or password was wrong.
 */
export function authFailure(error: unknown): AuthFailure | null {
  if (!error) return null;
  if (!(error instanceof ApiError)) return 'unexpected';
  switch (error.status) {
    case 401:
      return 'invalid-credentials';
    case 409:
      return 'email-taken';
    case 429:
      return 'too-many';
    case 503:
      return 'unavailable';
    case 400:
      return 'invalid';
    default:
      return 'unexpected';
  }
}
