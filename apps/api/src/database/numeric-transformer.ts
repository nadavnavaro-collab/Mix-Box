import type { ValueTransformer } from 'typeorm';

/** pg returns numeric as a string (to keep precision); the API works with numbers. */
export const numericToNumber: ValueTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};
