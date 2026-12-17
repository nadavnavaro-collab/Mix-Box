import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './safe-return-to';

// covers auth-age-gate AC9, T8: no open redirect after login
describe('safeReturnTo', () => {
  it.each([
    ['/shop', '/shop'],
    ['/products/cola?size=3', '/products/cola?size=3'],
    ['/checkout#pay', '/checkout#pay'],
    ['/', '/'],
  ])('keeps the internal path %p', (value, expected) => {
    expect(safeReturnTo(value)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    '',
    'shop',
    '//evil.example',
    '/\\evil.example',
    'https://evil.example/',
    // built, so the linter doesn't read it as a script URL in our own code
    ['javascript', 'alert(1)'].join(':'),
    ' /shop',
    '/\t/evil.example',
    '/\n/evil.example',
    '/login',
    '/login?returnTo=/shop',
  ])('sends %p home', (value) => {
    expect(safeReturnTo(value)).toBe('/');
  });
});
