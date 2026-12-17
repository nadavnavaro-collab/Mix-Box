/**
 * The visitor's answer to "are you 18 or older?": not asked yet, yes, or no.
 * Only `adult` shows alcohol; while `unknown`, the web app asks the question.
 * One name end to end: the API's `viewer.age`, the response's `age`, the web.
 */
export type AgeStatus = 'unknown' | 'adult' | 'minor';

/** GET / POST /api/age-declaration. */
export interface AgeStatusResponse {
  age: AgeStatus;
}

/** POST /api/age-declaration: the visitor's answer. */
export interface AgeDeclaration {
  adult: boolean;
}
