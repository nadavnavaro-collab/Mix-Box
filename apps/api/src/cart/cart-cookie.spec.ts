import { createHash } from 'node:crypto';
import {
  CART_COOKIE,
  cartCookieOptions,
  cartTokenOf,
  clearCartCookieOptions,
  hashCartToken,
  newCartToken,
} from './cart-cookie';

const HTTPS_ORIGIN = 'https://mixbox.example';
const DEV_ORIGIN = 'http://localhost:4200';

describe('the guest cart cookie (persistent-cart AC1, AC10, T5)', () => {
  it('is mixbox_cart: httpOnly, SameSite=Lax, path /api, for 30 days, on this host only', () => {
    expect(CART_COOKIE).toBe('mixbox_cart');
    expect(cartCookieOptions(DEV_ORIGIN)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/api',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      secure: false,
    });
  });

  it('is Secure whenever the web app is on https', () => {
    expect(cartCookieOptions(HTTPS_ORIGIN).secure).toBe(true);
    expect(cartCookieOptions('HTTPS://mixbox.example').secure).toBe(true);
  });

  it('clears with the same path and flags and no lifetime', () => {
    expect(clearCartCookieOptions(HTTPS_ORIGIN)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/api',
      secure: true,
    });
  });

  it('a new token is 32 random bytes, url-safe, never repeated', () => {
    const tokens = new Set(Array.from({ length: 50 }, newCartToken));
    expect(tokens.size).toBe(50);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    }
  });

  it('stores only the SHA-256 of the token, in hex', () => {
    const token = newCartToken();
    expect(hashCartToken(token)).toBe(
      createHash('sha256').update(token).digest('hex'),
    );
    expect(hashCartToken(token)).toHaveLength(64);
  });

  describe('cartTokenOf', () => {
    it('reads the token the browser sent', () => {
      const token = newCartToken();
      expect(cartTokenOf({ cookies: { mixbox_cart: token } })).toBe(token);
    });

    it.each([
      ['no cookies at all', undefined],
      ['no cart cookie', {}],
      ['an empty one', { mixbox_cart: '' }],
      ['a value of the wrong shape', { mixbox_cart: 'abc' }],
      ['a value with other characters', { mixbox_cart: `${'a'.repeat(42)}=` }],
      ['a non-string', { mixbox_cart: ['x'] }],
    ])('treats %s as none', (_case, cookies) => {
      expect(cartTokenOf({ cookies })).toBeNull();
    });
  });
});
