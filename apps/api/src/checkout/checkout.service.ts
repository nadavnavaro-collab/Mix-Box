import type {
  CartView,
  CheckoutContact,
  CheckoutValidateRequest,
  CheckoutValidateResponse,
} from '@mixbox/contracts';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import type { Viewer } from '../age/viewer';
import { liveCartQuery } from '../cart/cart.queries';
import { emptyCartView } from '../cart/cart-view';
import { pricedCart } from '../cart/priced-cart';
import type { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import {
  checkoutBlockers,
  fulfillmentPreview,
  priceChanges,
} from './checkout-review';

/** The profile's details as the checkout form prefills them. */
export function contactOf(user: User): CheckoutContact {
  return {
    phone: user.phone,
    address:
      user.city !== null && user.street !== null && user.buildingNumber !== null
        ? {
            city: user.city,
            street: user.street,
            buildingNumber: user.buildingNumber,
          }
        : null,
    marketingConsent: user.marketingConsent,
  };
}

/**
 * The review before payment: the customer's cart priced now, exactly as
 * the cart reads it, against what the page last showed. Writes nothing.
 */
@Injectable()
export class CheckoutService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly users: UsersService,
  ) {}

  async validate(
    userId: string,
    viewer: Viewer,
    shown: CheckoutValidateRequest,
  ): Promise<CheckoutValidateResponse> {
    const [cart, user] = await Promise.all([
      this.cartOf(userId, viewer),
      this.users.findById(userId),
    ]);
    // AuthGuard has just found this user; gone since is a signed-out session
    if (!user) throw new UnauthorizedException();
    const blockers = checkoutBlockers(cart);
    return {
      cart,
      changes: priceChanges(cart, shown),
      blockers,
      canCheckout: blockers.length === 0,
      fulfillment: fulfillmentPreview(cart.totals.finalTotal),
      contact: contactOf(user),
    };
  }

  private async cartOf(userId: string, viewer: Viewer): Promise<CartView> {
    const cart = await liveCartQuery(this.manager, { userId }).getOne();
    if (!cart) return emptyCartView();
    return (await pricedCart(this.manager, cart.id, viewer)).view;
  }
}
