import type { TransformFnParams } from 'class-transformer';

/** Text fields are trimmed before they are checked (spec "Validation rules"). */
export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Emails are compared and stored lowercase. */
export const trimLower = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
