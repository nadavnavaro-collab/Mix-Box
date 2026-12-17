import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-client';
import { authFailure } from './auth-failure';

// covers auth-age-gate AC2, AC9, T9: the server's answer as one friendly message
describe('authFailure', () => {
  it.each([
    [new ApiError(401, 'INVALID_CREDENTIALS'), 'invalid-credentials'],
    [new ApiError(401), 'invalid-credentials'],
    [new ApiError(409, 'EMAIL_TAKEN'), 'email-taken'],
    [new ApiError(429), 'too-many'],
    [new ApiError(503, 'AUTH_UNAVAILABLE'), 'unavailable'],
    [new ApiError(400), 'invalid'],
    [new ApiError(500), 'unexpected'],
    [new TypeError('Failed to fetch'), 'unexpected'],
  ] as const)('maps %p to %p', (error, failure) => {
    expect(authFailure(error)).toBe(failure);
  });

  it('is null without an error', () => {
    expect(authFailure(null)).toBeNull();
  });
});
