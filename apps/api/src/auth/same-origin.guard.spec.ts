import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation';
import { SameOriginGuard } from './same-origin.guard';

// covers auth-age-gate AC8, T5: the cookie readers accept only the web app's origin
const APP_ORIGIN = 'https://mixbox.example';
const guard = new SameOriginGuard({
  get: () => APP_ORIGIN,
} as unknown as ConfigService<Env, true>);

const contextWith = (origin?: string) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ headers: origin === undefined ? {} : { origin } }),
    }),
  }) as unknown as ExecutionContext;

describe('SameOriginGuard', () => {
  it('lets the web app through', () => {
    expect(guard.canActivate(contextWith(APP_ORIGIN))).toBe(true);
  });

  it.each([
    ['no Origin', undefined],
    ['another site', 'https://evil.example'],
    ['a look-alike subdomain', 'https://mixbox.example.evil.example'],
    ['http instead of https', 'http://mixbox.example'],
    ['another port', 'https://mixbox.example:8443'],
    ['"null" (a sandboxed frame)', 'null'],
  ])('answers 403 for %s', (_, origin) => {
    expect(() => guard.canActivate(contextWith(origin))).toThrow(
      ForbiddenException,
    );
  });
});
