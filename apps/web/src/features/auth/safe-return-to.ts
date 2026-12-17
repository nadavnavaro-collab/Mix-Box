import { ROUTE_PATTERNS } from '../../lib/routes';

/**
 * Where to go after login: `value` only when it is a path on this site.
 * `//host` and `/\host` are read by browsers as another site, and they drop
 * tabs and newlines from URLs, so `/\t/host` would become `//host`.
 * Back to /login would only show the form again.
 */
export function safeReturnTo(value: string | null | undefined): string {
  const home = ROUTE_PATTERNS.home;
  if (!value || !value.startsWith('/')) return home;
  if (value[1] === '/' || value[1] === '\\') return home;
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f]/.test(value)) return home;
  const path = value.split(/[?#]/)[0];
  if (path === ROUTE_PATTERNS.login) return home;
  return value;
}
