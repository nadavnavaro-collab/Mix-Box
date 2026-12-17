import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

export interface ConfigureAppOptions {
  /** Proxies whose X-Forwarded-For is trusted for the client IP (the throttle's key); 0 = none. */
  trustProxy?: number;
}

export interface ConfigureAppOptions {
  /** Proxies whose X-Forwarded-For is trusted for the client IP (the throttle's key); 0 = none. */
  trustProxy?: number;
}

/**
 * How every HTTP request is read, set once for main.ts and the HTTP tests:
 * - helmet's security headers on every answer (and no `X-Powered-By`)
 * - cookies parsed, for the 18+ declaration (`@CurrentViewer()`) and the
 *   refresh cookie (`/api/auth/refresh`, `/logout`)
 * - `extended` query parsing, so the nested list query
 *   (`?filters[category]=snacks`) arrives as an object, like the contract
 * - strict validation: an unknown parameter (`?filters[categry]=snacks`) is a
 *   400, not silently dropped, so a typo in the typed query shows up at once
 * - the client IP from the trusted proxies only, so a forged header can't
 *   reset the throttle
 */
export function configureApp(
  app: NestExpressApplication,
  { trustProxy = 0 }: ConfigureAppOptions = {},
): void {
  app.use(helmet());
  app.set('query parser', 'extended');
  app.set('trust proxy', trustProxy > 0 ? trustProxy : false);
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
