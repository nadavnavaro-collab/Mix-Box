/** `05X-XXXXXXX` or `0X-XXXXXXX`, the dash optional: the same rule as the API. */
const PHONE = /^(05\d|0[23489])-?\d{7}$/;

/** An Israeli mobile or landline, as the API takes it (spaces around are fine). */
export const isPhone = (value: string): boolean => PHONE.test(value.trim());

/** A stored phone (digits only) as people write it: `050-1234567`, `03-1234567`. */
export function formatPhone(value: string): string {
  const match = PHONE.exec(value.trim());
  if (!match) return value;
  const [, prefix] = match;
  const digits = value.replace(/\D/g, '');
  return `${prefix}-${digits.slice(prefix.length)}`;
}
