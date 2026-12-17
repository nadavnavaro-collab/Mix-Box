import { AuthErrorCode } from '@mixbox/contracts';
import { authError } from './auth-errors';

describe('authError (auth-age-gate T2)', () => {
  it.each<[AuthErrorCode, number]>([
    [AuthErrorCode.INVALID_CREDENTIALS, 401],
    [AuthErrorCode.EMAIL_TAKEN, 409],
    [AuthErrorCode.TOKEN_EXPIRED, 401],
    [AuthErrorCode.UNAUTHENTICATED, 401],
    [AuthErrorCode.AUTH_UNAVAILABLE, 503],
  ])('%s is a %i with the code in the body', (code, status) => {
    const error = authError(code);
    expect(error.getStatus()).toBe(status);
    expect(error.getResponse()).toEqual({
      statusCode: status,
      code,
      message: expect.any(String),
    });
  });

  // covers AC2: one message whether the email or the password was wrong
  it('gives the generic login message', () => {
    expect(
      authError(AuthErrorCode.INVALID_CREDENTIALS).getResponse(),
    ).toMatchObject({
      message: 'האימייל או הסיסמה שגויים',
    });
  });
});
