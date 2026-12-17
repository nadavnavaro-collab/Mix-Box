import { GUEST_CART_DAYS } from '@mixbox/contracts';
import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { Cart } from './entities/cart.entity';

/** Which cart a request reaches: a customer's by our user id, a guest's by the cookie's hash. */
export type CartKey = { userId: string } | { guestTokenHash: string };

/**
 * A guest cart untouched for `GUEST_CART_DAYS`, on the cart alias: gone for
 * every read and write, and what the daily cleanup deletes, so the two never
 * disagree. Customer carts never expire. Takes `guestCartParameters`.
 */
export const guestCartExpired = (alias: string) =>
  `${alias}."guestTokenHash" IS NOT NULL AND ${alias}."updatedAt" <= now() - make_interval(days => :guestCartDays)`;

export const guestCartParameters = { guestCartDays: GUEST_CART_DAYS };

/** The cart of `key`, unless it is an expired guest cart. */
export function liveCartQuery(
  manager: EntityManager,
  key: CartKey,
): SelectQueryBuilder<Cart> {
  const query = manager.createQueryBuilder(Cart, 'cart');
  if ('userId' in key) {
    return query.where('cart.userId = :userId', { userId: key.userId });
  }
  return query
    .where('cart.guestTokenHash = :guestTokenHash', {
      guestTokenHash: key.guestTokenHash,
    })
    .andWhere(`NOT (${guestCartExpired('cart')})`, guestCartParameters);
}
