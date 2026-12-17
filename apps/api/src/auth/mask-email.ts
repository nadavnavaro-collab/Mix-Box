/**
 * An email fit for a log line: the first letter and the domain
 * (`d***@example.com`). Anything that isn't an email is hidden entirely.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return '***';
  const lower = email.toLowerCase();
  return `${lower[0]}***${lower.slice(at)}`;
}
