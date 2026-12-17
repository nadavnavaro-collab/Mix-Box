import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { requireJson } from './require-json.middleware';

const run = (is: string | false | null) => {
  const req = { is: jest.fn().mockReturnValue(is) } as unknown as Request;
  const next = jest.fn();
  const call = () => requireJson(req, {} as Response, next);
  return { req, next, call };
};

describe('requireJson', () => {
  it('passes a JSON body on', () => {
    const { req, next, call } = run('application/json');
    call();
    expect(req.is).toHaveBeenCalledWith('application/json');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it.each<[string, false | null]>([
    ['a form post', false],
    ['no body', null],
  ])('refuses %s with 415, without going on', (_case, is) => {
    const { next, call } = run(is);
    expect(call).toThrow(UnsupportedMediaTypeException);
    expect(next).not.toHaveBeenCalled();
  });
});
