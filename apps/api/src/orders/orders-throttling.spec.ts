import { Reflector } from '@nestjs/core';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { RequestUser } from '../auth/auth.guard';
import { CustomerThrottlerGuard } from './orders-throttling';

// covers checkout-order-history AC4 (security review): order throttles per customer

class Exposed extends CustomerThrottlerGuard {
  trackerOf(request: { user?: RequestUser; ip?: string }) {
    return this.getTracker(request);
  }
}

const guard = new Exposed([], {} as ThrottlerStorage, new Reflector());
const user: RequestUser = {
  id: 'b7c1e0de-0000-4000-8000-000000000001',
  role: 'CUSTOMER',
  supabaseUserId: 's1',
};

describe('CustomerThrottlerGuard', () => {
  it('tracks the logged-in customer, whatever the IP', async () => {
    expect(await guard.trackerOf({ user, ip: '203.0.113.9' })).toBe(
      `user:${user.id}`,
    );
  });

  it('falls back to the client IP without a customer', async () => {
    expect(await guard.trackerOf({ ip: '203.0.113.9' })).toBe('ip:203.0.113.9');
  });
});
