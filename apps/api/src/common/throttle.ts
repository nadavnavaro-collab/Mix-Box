import type { ThrottlerOptions } from '@nestjs/throttler';
import { NEW_GUEST_CART_THROTTLER } from '../cart/cart-throttling';

/** Throttle windows in milliseconds, as `@nestjs/throttler` counts them. */
export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

/**
 * The named windows, configured once in `AppModule`. A controller opts in with
 * `@UseGuards(ThrottlerGuard)` and sets its own numbers per window in
 * `@Throttle`; these limits apply only where a route sets none.
 */
export const THROTTLERS: ThrottlerOptions[] = [
  { name: 'minute', ttl: MINUTE, limit: 60 },
  { name: 'day', ttl: DAY, limit: 1000 },
  // Counts only cart adds that open a guest cart; skipped on every other route
  NEW_GUEST_CART_THROTTLER,
];
