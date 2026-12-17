import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Refuses a request whose body isn't JSON with a 415. A cross-site form post
 * (no CORS preflight) can't send `application/json`, so a route bound to this
 * can only be called from our own pages. Bind it to a controller with
 * `consumer.apply(requireJson).forRoutes(SomeController)`.
 */
export function requireJson(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.is('application/json')) {
    throw new UnsupportedMediaTypeException('JSON only');
  }
  next();
}
