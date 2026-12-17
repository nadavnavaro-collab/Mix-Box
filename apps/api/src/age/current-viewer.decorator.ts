import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import { viewerFrom, type Viewer } from './viewer';

/**
 * `@CurrentViewer() viewer: Viewer`: controllers never decide how age is known.
 * A response that depends on the viewer differs per age cookie for the same
 * URL, so it is marked private here: a shared cache (CDN, proxy) must never
 * serve an adult's list, with alcohol, to a guest.
 */
export const CurrentViewer = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Viewer => {
    const http = context.switchToHttp();
    http.getResponse<Response>().setHeader('Cache-Control', 'private');
    return viewerFrom(http.getRequest<Request>());
  },
);
