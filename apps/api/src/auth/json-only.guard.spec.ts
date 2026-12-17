import {
  type ExecutionContext,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { Request } from 'express';
import { JsonOnlyGuard } from './json-only.guard';

// covers auth-age-gate AC8, T7: the auth endpoints accept only application/json
const guard = new JsonOnlyGuard();

function contextFor(method: string, contentType?: string) {
  const request = {
    method,
    is: (type: string) =>
      contentType === undefined
        ? null
        : contentType.split(';')[0].trim() === type
          ? type
          : false,
  } as unknown as Request;
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JsonOnlyGuard', () => {
  it.each(['application/json', 'application/json; charset=utf-8'])(
    'lets a POST with %p through',
    (type) => {
      expect(guard.canActivate(contextFor('POST', type))).toBe(true);
    },
  );

  // a cross-site form can send these without a CORS preflight
  it.each([
    'text/plain',
    'application/x-www-form-urlencoded',
    'multipart/form-data',
    undefined,
  ])('answers 415 to a POST with %p', (type) => {
    expect(() => guard.canActivate(contextFor('POST', type))).toThrow(
      UnsupportedMediaTypeException,
    );
  });

  it('lets a GET through: it has no body', () => {
    expect(guard.canActivate(contextFor('GET'))).toBe(true);
  });
});
