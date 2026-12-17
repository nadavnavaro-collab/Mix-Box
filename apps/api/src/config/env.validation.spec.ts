import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const url = 'postgres://user:pass@localhost:5432/db';
  const supabase = {
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'YOUR_PUBLISHABLE_KEY_HERE',
    SUPABASE_SECRET_KEY: 'YOUR_SECRET_KEY_HERE',
  };
  const base = { DATABASE_URL: url, ...supabase };

  it('returns typed values with defaults', () => {
    expect(validateEnv(base)).toMatchObject({
      DATABASE_URL: url,
      PORT: 3000,
      NODE_ENV: 'development',
    });
  });

  it('converts PORT to a number', () => {
    expect(validateEnv({ ...base, PORT: '4000' }).PORT).toBe(4000);
  });

  it('names a missing DATABASE_URL', () => {
    expect(() => validateEnv({ ...supabase })).toThrow(/DATABASE_URL/);
  });

  it('rejects a PORT that is not a port number', () => {
    expect(() => validateEnv({ ...base, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'prod' })).toThrow(
      /NODE_ENV/,
    );
  });

  // covers T12 (security review): the throttles' client IP
  describe('TRUST_PROXY', () => {
    it('defaults to 0, no proxy trusted', () => {
      expect(validateEnv(base).TRUST_PROXY).toBe(0);
    });

    it('converts the number of proxy hops', () => {
      expect(validateEnv({ ...base, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    });

    it.each(['-1', '6', 'true', '1.5'])('rejects %p', (value) => {
      expect(() => validateEnv({ ...base, TRUST_PROXY: value })).toThrow(
        /TRUST_PROXY/,
      );
    });
  });

  // covers auth-age-gate AC8, T2: the API is the only holder of the Supabase keys
  describe('Supabase and the app origin', () => {
    it.each([
      'SUPABASE_URL',
      'SUPABASE_PUBLISHABLE_KEY',
      'SUPABASE_SECRET_KEY',
    ] as const)('names a missing %s', (name) => {
      const env: Record<string, string> = { ...base };
      delete env[name];
      expect(() => validateEnv(env)).toThrow(new RegExp(name));
    });

    it('rejects a SUPABASE_URL that is not a URL', () => {
      expect(() =>
        validateEnv({ ...base, SUPABASE_URL: 'project.supabase' }),
      ).toThrow(/SUPABASE_URL/);
    });

    it('drops a trailing slash from SUPABASE_URL, so the issuer and JWKS URLs match', () => {
      expect(
        validateEnv({ ...base, SUPABASE_URL: 'https://project.supabase.co/' })
          .SUPABASE_URL,
      ).toBe('https://project.supabase.co');
    });

    it('accepts a local Supabase on http', () => {
      expect(
        validateEnv({ ...base, SUPABASE_URL: 'http://127.0.0.1:54321' })
          .SUPABASE_URL,
      ).toBe('http://127.0.0.1:54321');
    });

    // covers T12 (security review): keys and the refresh cookie never travel
    // over plain http, except to this machine
    it.each([
      'http://project.supabase.co',
      'http://localhost.evil.example',
      'http://10.0.0.5:54321',
    ])('rejects the plain-http SUPABASE_URL %p', (value) => {
      expect(() => validateEnv({ ...base, SUPABASE_URL: value })).toThrow(
        /SUPABASE_URL/,
      );
    });

    it.each(['http://localhost:54321', 'http://127.0.0.1:54321'])(
      'accepts the local plain-http SUPABASE_URL %p',
      (value) => {
        expect(validateEnv({ ...base, SUPABASE_URL: value }).SUPABASE_URL).toBe(
          value,
        );
      },
    );

    it.each(['http://mixbox.example', 'http://localhost.evil.example:4200'])(
      'rejects the plain-http APP_ORIGIN %p',
      (origin) => {
        expect(() => validateEnv({ ...base, APP_ORIGIN: origin })).toThrow(
          /APP_ORIGIN/,
        );
      },
    );

    it.each(['http://localhost:4200', 'http://127.0.0.1:4200'])(
      'accepts the local plain-http APP_ORIGIN %p',
      (origin) => {
        expect(validateEnv({ ...base, APP_ORIGIN: origin }).APP_ORIGIN).toBe(
          origin,
        );
      },
    );

    it('defaults APP_ORIGIN to the web dev server outside production', () => {
      expect(validateEnv(base).APP_ORIGIN).toBe('http://localhost:4200');
    });

    it('requires APP_ORIGIN in production', () => {
      expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(
        /APP_ORIGIN/,
      );
      expect(
        validateEnv({
          ...base,
          NODE_ENV: 'production',
          APP_ORIGIN: 'https://mixbox.example',
        }).APP_ORIGIN,
      ).toBe('https://mixbox.example');
    });

    it.each([
      'https://mixbox.example/',
      'https://mixbox.example/shop',
      'mixbox.example',
      'ftp://mixbox.example',
    ])('rejects the APP_ORIGIN %p, which is not a bare origin', (origin) => {
      expect(() => validateEnv({ ...base, APP_ORIGIN: origin })).toThrow(
        /APP_ORIGIN/,
      );
    });

    it('accepts the optional admin seed values', () => {
      expect(
        validateEnv({
          ...base,
          ADMIN_EMAIL: 'admin@example.com',
          ADMIN_PASSWORD: 'long-enough',
        }),
      ).toMatchObject({ ADMIN_EMAIL: 'admin@example.com' });
      expect(validateEnv(base).ADMIN_EMAIL).toBeUndefined();
    });

    it('rejects an invalid admin email or a short admin password', () => {
      expect(() =>
        validateEnv({ ...base, ADMIN_EMAIL: 'not-an-email' }),
      ).toThrow(/ADMIN_EMAIL/);
      expect(() => validateEnv({ ...base, ADMIN_PASSWORD: 'short' })).toThrow(
        /ADMIN_PASSWORD/,
      );
    });

    it('never puts a value in the error message', () => {
      const error = (() => {
        try {
          validateEnv({ ...base, SUPABASE_URL: 'secret-looking-value' });
        } catch (e) {
          return e as Error;
        }
        return null;
      })();
      expect(error?.message).not.toContain('secret-looking-value');
    });
  });

  it('starts without a Gemini key, with the default model', () => {
    const env = validateEnv(base);
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.GEMINI_MODEL).toBe('gemini-3.5-flash-lite');
  });
});
