/** What a removed detail becomes in the text the model receives. */
export const REMOVED = '[הוסר]';

const PATTERNS = [
  // e-mail addresses
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  // Israeli phone numbers: 0 or 972 (with or without +, and "(0)"), then the
  // area code and 7 digits in any grouping of spaces or dashes
  /(?:(?:\+|\b)972[\s-]?(?:\(0\)[\s-]?)?|\b0)(?:5\d|[23489]|7\d)(?:[\s-]?\d){7}\b/g,
  // 9-digit ID numbers
  /\b\d{9}\b/g,
];

/**
 * Removes contact details and ID numbers before the text leaves the server:
 * the free tier may use what is sent. Counts like "8" or "ל־30" stay.
 */
export function stripPersonalDetails(text: string): string {
  return PATTERNS.reduce(
    (rest, pattern) => rest.replace(pattern, REMOVED),
    text,
  );
}
