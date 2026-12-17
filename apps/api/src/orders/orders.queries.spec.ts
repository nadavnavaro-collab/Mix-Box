import { DataSource } from 'typeorm';
import { ENTITIES } from '../database/entities';
import { Order } from './entities/order.entity';
import { orderItemCount } from './orders.queries';

// covers checkout-order-history AC9 (review): subqueries from the entities (standard backend/query-rules)

/** A real Postgres query builder, never connected: the SQL comes from the entity metadata. */
const sql = new DataSource({ type: 'postgres', entities: ENTITIES });
beforeAll(async () => {
  await (
    sql as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
});

describe('orderItemCount', () => {
  const text = () => {
    const query = sql.createQueryBuilder(Order, 'o');
    return query.select(orderItemCount(query, 'o'), 'itemCount').getQuery();
  };

  it('sums the loose packages from the order’s own items', () => {
    expect(text()).toContain('FROM "order_item" "i"');
    expect(text()).toContain('"i"."orderId" = "o"."id"');
    expect(text()).toContain('"i"."orderBoxId" IS NULL');
    expect(text()).toContain('COALESCE(SUM("i"."quantity"), 0)');
  });

  it('adds one per box of the order', () => {
    expect(text()).toContain('FROM "order_box" "b"');
    expect(text()).toContain('"b"."orderId" = "o"."id"');
  });
});
