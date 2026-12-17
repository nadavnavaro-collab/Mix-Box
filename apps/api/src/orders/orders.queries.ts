import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { OrderBox } from './entities/order-box.entity';
import { OrderItem } from './entities/order-item.entity';

/**
 * An order's item count on the order alias of `query`, from its own rows,
 * as the cart counts: loose packages plus one per box. Built from the
 * entities, so TypeORM writes the table and column names.
 */
export function orderItemCount(
  query: SelectQueryBuilder<ObjectLiteral>,
  alias: string,
): string {
  const loose = query
    .subQuery()
    .select('COALESCE(SUM(i.quantity), 0)')
    .from(OrderItem, 'i')
    .where(`i.orderId = ${alias}.id`)
    .andWhere('i.orderBoxId IS NULL')
    .getQuery();
  const boxes = query
    .subQuery()
    .select('COUNT(*)')
    .from(OrderBox, 'b')
    .where(`b.orderId = ${alias}.id`)
    .getQuery();
  return `${loose} + ${boxes}`;
}
