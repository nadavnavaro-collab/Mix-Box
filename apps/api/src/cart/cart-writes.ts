import type { EntityManager } from 'typeorm';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';
import { stockExceeded } from './cart-errors';
import {
  type CartKey,
  guestCartExpired,
  guestCartParameters,
  liveCartQuery,
} from './cart.queries';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';

/**
 * The cart of `key`, created on its first write, locked for the rest of the
 * transaction: the stock check reads the cart's quantities and then writes,
 * so two writes to one cart must not interleave. An expired guest cart is
 * deleted first, so the write starts an empty one.
 */
export async function openCart(
  manager: EntityManager,
  key: CartKey,
): Promise<Cart> {
  if ('guestTokenHash' in key) {
    await manager
      .createQueryBuilder()
      .delete()
      .from(Cart)
      .where('"guestTokenHash" = :guestTokenHash', key)
      .andWhere(guestCartExpired('cart'), guestCartParameters)
      .execute();
  }
  await manager
    .createQueryBuilder()
    .insert()
    .into(Cart)
    .values(key)
    .orIgnore()
    .execute();
  return liveCartQuery(manager, key)
    .setLock('pessimistic_write')
    .getOneOrFail();
}

/** The live cart of `key`, locked; null when there is none. */
export function lockLiveCart(
  manager: EntityManager,
  key: CartKey,
): Promise<Cart | null> {
  return liveCartQuery(manager, key).setLock('pessimistic_write').getOne();
}

export async function touchCart(manager: EntityManager, cartId: number) {
  await manager
    .createQueryBuilder()
    .update(Cart)
    .set({ updatedAt: () => 'now()' })
    .where('id = :cartId', { cartId })
    .execute();
}

/** How many of each size the cart holds, loose and in boxes together. One query. */
export async function quantitiesInCart(
  manager: EntityManager,
  cartId: number,
  variantIds: number[],
): Promise<Map<number, number>> {
  if (variantIds.length === 0) return new Map();
  const rows = await manager
    .createQueryBuilder(CartItem, 'item')
    .select('item.variantId', 'variantId')
    .addSelect('SUM(item.quantity)::int', 'quantity')
    .where('item.cartId = :cartId', { cartId })
    .andWhere('item.variantId IN (:...variantIds)', { variantIds })
    .groupBy('item.variantId')
    .getRawMany<{ variantId: number; quantity: number }>();
  return new Map(rows.map((row) => [row.variantId, row.quantity]));
}

/**
 * Stock is checked, not reserved: what the rest of the cart holds plus what
 * the request asks may not pass the stock (409 with what is left).
 */
export function checkStock(
  variant: Pick<ProductVariant, 'id' | 'inStock'>,
  restOfCart: number,
  asked: number,
): void {
  if (restOfCart + asked > variant.inStock) {
    throw stockExceeded(variant.id, Math.max(0, variant.inStock - restOfCart));
  }
}
