import { AuthErrorCode, type AuthErrorResponse } from '@mixbox/contracts';
import { HttpException, HttpStatus } from '@nestjs/common';

const STATUS: Record<AuthErrorCode, HttpStatus> = {
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  EMAIL_TAKEN: HttpStatus.CONFLICT,
  TOKEN_EXPIRED: HttpStatus.UNAUTHORIZED,
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  AUTH_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
};

/** For logs and API clients; the web app shows its own copy per `code`. */
const MESSAGE: Record<AuthErrorCode, string> = {
  INVALID_CREDENTIALS: 'האימייל או הסיסמה שגויים',
  EMAIL_TAKEN: 'כבר יש חשבון עם האימייל הזה',
  TOKEN_EXPIRED: 'The access token has expired',
  UNAUTHENTICATED: 'Not signed in',
  AUTH_UNAVAILABLE: 'Sign-in is unavailable right now, try again soon',
};

/** The one way an auth failure leaves the API: `{ statusCode, code, message }`. */
export function authError(code: AuthErrorCode): HttpException {
  const statusCode = STATUS[code];
  const body: AuthErrorResponse = { statusCode, code, message: MESSAGE[code] };
  return new HttpException(body, statusCode);
}
