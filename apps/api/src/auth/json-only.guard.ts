import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { Request } from 'express';

/**
 * The auth endpoints take only `application/json`. A cross-site HTML form
 * can post `text/plain`, url-encoded or multipart without a CORS preflight;
 * JSON can't, so this closes that path before any cookie is read.
 */
@Injectable()
export class JsonOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (request.method === 'GET' || request.method === 'HEAD') return true;
    if (!request.is('application/json')) {
      throw new UnsupportedMediaTypeException('Send application/json');
    }
    return true;
  }
}
