import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.validation';

/**
 * Refresh and logout act on the refresh cookie, which the browser attaches
 * to any request to `/api/auth`. They accept only a request whose `Origin`
 * is the web app's own; browsers always send `Origin` on a POST.
 */
@Injectable()
export class SameOriginGuard implements CanActivate {
  private readonly appOrigin: string;

  constructor(config: ConfigService<Env, true>) {
    this.appOrigin = config.get('APP_ORIGIN', { infer: true });
  }

  canActivate(context: ExecutionContext): boolean {
    const { origin } = context.switchToHttp().getRequest<Request>().headers;
    if (origin !== this.appOrigin) {
      throw new ForbiddenException('Cross-origin request refused');
    }
    return true;
  }
}
