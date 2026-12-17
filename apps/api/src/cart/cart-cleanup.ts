import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CartService } from './cart.service';

export const GUEST_CART_CLEANUP = 'guest-cart-cleanup';

/**
 * Reads already treat an expired guest cart as gone; this removes the rows.
 * Without it, carts whose cookie never comes back — most abandoned carts —
 * would stay forever. Daily, at a quiet hour.
 */
@Injectable()
export class CartCleanup {
  private readonly logger = new Logger(CartCleanup.name);

  constructor(private readonly carts: CartService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: GUEST_CART_CLEANUP })
  async run(): Promise<void> {
    try {
      const deleted = await this.carts.deleteExpiredGuestCarts();
      this.logger.log(`Deleted ${deleted} expired guest carts`);
    } catch (error) {
      // Tomorrow's run tries again; a throw would only reach the scheduler
      this.logger.error(
        `Guest cart cleanup failed: ${error instanceof Error ? error.name : typeof error}`,
      );
    }
  }
}
