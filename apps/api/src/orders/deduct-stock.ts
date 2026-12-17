import type { EntityManager } from 'typeorm';
import type { CartItem } from '../cart/entities/cart-item.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { stockChanged } from './order-errors';

/**
 * Takes the cart's quantities off the stock, summed per size over loose
 * lines and boxes. Sizes go in id order, so two orders lock rows in the
 * same order and can't deadlock. The `inStock >= n` condition makes the
 * check and the write one statement: a size another order emptied updates
 * no row, and the thrown 409 rolls back every deduction before it.
 */
export async function deductStock(
  manager: EntityManager,
  items: Pick<CartItem, 'variantId' | 'quantity'>[],
): Promise<void> {
  const perSize = new Map<number, number>();
  for (const { variantId, quantity } of items) {
    perSize.set(variantId, (perSize.get(variantId) ?? 0) + quantity);
  }
  for (const [id, n] of [...perSize].sort(([a], [b]) => a - b)) {
    const { affected } = await manager
      .createQueryBuilder()
      .update(ProductVariant)
      .set({ inStock: () => '"inStock" - :n' })
      .where('id = :id AND "isForSale" AND "inStock" >= :n', { id, n })
      .execute();
    if (affected !== 1) throw stockChanged(id);
  }
}
