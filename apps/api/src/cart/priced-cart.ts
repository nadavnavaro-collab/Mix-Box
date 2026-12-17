import type { CartView } from '@mixbox/contracts';
import type { EntityManager } from 'typeorm';
import type { Viewer } from '../age/viewer';
import {
  essentialsUnavailableByBox,
  visibleVariantsQuery,
} from '../box-quote/box-quote.queries';
import { type CartRows, toCartView } from './cart-view';
import { CartBox } from './entities/cart-box.entity';
import { CartItem } from './entities/cart-item.entity';

/**
 * A cart's rows and the catalog as it is now, and the view priced from
 * them. The one way a cart is priced: the cart's answers, checkout's review
 * and the order all go through here, so they can't disagree.
 */
export async function pricedCart(
  manager: EntityManager,
  cartId: number,
  viewer: Viewer,
): Promise<{ rows: CartRows; view: CartView }> {
  const [boxes, items] = await Promise.all([
    manager.find(CartBox, {
      where: { cartId },
      relations: { box: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    }),
    manager.find(CartItem, {
      where: { cartId },
      order: { createdAt: 'ASC', id: 'ASC' },
    }),
  ]);
  const variantIds = [...new Set(items.map((item) => item.variantId))];
  const boxIds = [
    ...new Set(boxes.flatMap((box) => (box.boxId === null ? [] : [box.boxId]))),
  ];
  const [variants, essentialsUnavailable] = await Promise.all([
    variantIds.length > 0
      ? visibleVariantsQuery(manager, variantIds, viewer).getMany()
      : Promise.resolve([]),
    essentialsUnavailableByBox(manager, boxIds),
  ]);
  const rows = { boxes, items, variants, essentialsUnavailable };
  return { rows, view: toCartView(rows) };
}
