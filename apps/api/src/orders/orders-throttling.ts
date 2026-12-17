import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { RequestUser } from '../auth/auth.guard';

/**
 * Counts a route's `@Throttle` windows per customer, not per client IP: one
 * customer can't spread a budget over many addresses, and customers behind
 * one address (an office, a mobile carrier) don't share it. Goes after
 * `AuthGuard`, which sets the customer; without one it counts the IP, as
 * `ThrottlerGuard` does.
 */
@Injectable()
export class CustomerThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(request: {
    user?: RequestUser;
  }): Promise<string> {
    const { user } = request;
    return user ? `user:${user.id}` : `ip:${await super.getTracker(request)}`;
  }
}
