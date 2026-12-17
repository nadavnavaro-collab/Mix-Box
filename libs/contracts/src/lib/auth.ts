/**
 * What a user may do. Only our server writes it (the `seed:admin` script or
 * a promotion in our own table); a role inside the access token is never read.
 */
export const UserRole = {
  CUSTOMER: 'CUSTOMER',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

/** Shared by the server DTOs, the sign-up form and the `users` columns. */
export const NAME_MAX_LENGTH = 50;
export const EMAIL_MAX_LENGTH = 254;
/**
 * Length over complexity (OWASP). Supabase hashes with bcrypt, which ignores
 * everything past 72 bytes, so a longer password would only look stronger.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
/** An Israeli phone stored as digits only: 9 for a landline, 10 for a mobile. */
export const PHONE_MAX_LENGTH = 10;
export const CITY_MAX_LENGTH = 80;
export const STREET_MAX_LENGTH = 80;
/** Room for a letter, e.g. "12א". */
export const BUILDING_NUMBER_MAX_LENGTH = 10;

/** A delivery address is all three fields or none. */
export interface AddressInput {
  city: string;
  street: string;
  buildingNumber: string;
}

/** POST /api/auth/register. */
export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
  address?: AddressInput;
}

/** POST /api/auth/login. */
export interface LoginRequest {
  email: string;
  password: string;
}

/** The signed-in customer as the web app sees it; `id` is ours, not Supabase's. */
export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
}

/** Register, login and refresh; the refresh token travels only in its httpOnly cookie. */
export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

/**
 * The codes the web app maps to its own copy. Only `TOKEN_EXPIRED` makes it
 * try a refresh; every other 401 signs the customer out.
 */
export const AuthErrorCode = {
  /** Unknown email and wrong password look the same, so neither is revealed. */
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  AUTH_UNAVAILABLE: 'AUTH_UNAVAILABLE',
} as const;
export type AuthErrorCode = (typeof AuthErrorCode)[keyof typeof AuthErrorCode];

/** The body of an auth error; the web app reads `code`, never `message`. */
export interface AuthErrorResponse {
  statusCode: number;
  code: AuthErrorCode;
  message: string;
}
