import {
  clearRefreshCookieOptions,
  REFRESH_COOKIE,
  refreshCookieOptions,
  refreshTokenOf,
} from './refresh-cookie';

const HTTPS_ORIGIN = 'https://mixbox.example';
const DEV_ORIGIN = 'http://localhost:4200';

// covers auth-age-gate AC3, T3: the refresh token's cookie
describe('refreshCookieOptions', () => {
  it('is mixbox_refresh', () => {
    expect(REFRESH_COOKIE).toBe('mixbox_refresh');
  });

  it('is httpOnly, SameSite=Lax, sent only to /api/auth, for 30 days, on this host only', () => {
    expect(refreshCookieOptions(DEV_ORIGIN)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      secure: false,
    });
  });

  // covers T12 (security review): a missing NODE_ENV can't drop Secure
  it('is Secure whenever the web app is served over https', () => {
    expect(refreshCookieOptions(HTTPS_ORIGIN).secure).toBe(true);
    expect(refreshCookieOptions('HTTPS://mixbox.example').secure).toBe(true);
  });

  it('is not Secure for a plain-http origin (local development)', () => {
    expect(refreshCookieOptions(DEV_ORIGIN).secure).toBe(false);
    expect(refreshCookieOptions('http://127.0.0.1:4200').secure).toBe(false);
  });

  it('never names a domain, so subdomains never receive it', () => {
    expect(refreshCookieOptions(HTTPS_ORIGIN)).not.toHaveProperty('domain');
  });
});

describe('clearRefreshCookieOptions', () => {
  it('keeps the path and flags so the browser drops the same cookie, without a lifetime', () => {
    const { maxAge, ...rest } = refreshCookieOptions(HTTPS_ORIGIN);
    expect(maxAge).toBeDefined();
    expect(clearRefreshCookieOptions(HTTPS_ORIGIN)).toEqual(rest);
  });
});

// covers AC3: what counts as "no cookie" (204, not counted by the limit)
describe('refreshTokenOf', () => {
  it('is the mixbox_refresh cookie', () => {
    expect(refreshTokenOf({ cookies: { mixbox_refresh: 'abc' } })).toBe('abc');
  });

  it.each([
    ['no cookies at all', {}],
    ['no cookie parser output', { cookies: undefined }],
    ['other cookies only', { cookies: { mixbox_age: '1' } }],
    ['an empty cookie', { cookies: { mixbox_refresh: '' } }],
    ['a non-string cookie', { cookies: { mixbox_refresh: ['a', 'b'] } }],
  ])('is null for %s', (_, request) => {
    expect(refreshTokenOf(request)).toBeNull();
  });
});
