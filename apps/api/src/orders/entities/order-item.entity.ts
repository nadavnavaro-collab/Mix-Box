import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { ProductVariant } from '../../catalog/entities/product-variant.entity';
import { OrderBox } from './order-box.entity';
import { Order } from './order.entity';

/**
 * One size as it was ordered, loose or in a box. The name, size label and
 * price are copies: history is never joined to the catalog for display.
 */
@Entity('order_item')
@Index('IDX_order_item_order', ['orderId'])
@Check('CHK_order_item_quantity', '"quantity" >= 1')
@Check(
  'CHK_order_item_amounts',
  '"unitPrice" >= 0 AND "lineTotal" = "unitPrice" * "quantity"',
)
export class OrderItem {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int' })
  orderId!: number;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'orderId',
    foreignKeyConstraintName: 'FK_order_item_order',
  })
  order?: Relation<Order>;

  /** Null for a loose item. */
  @Column({ type: 'int', nullable: true })
  orderBoxId!: number | null;

  @ManyToOne(() => OrderBox, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({
    name: 'orderBoxId',
    foreignKeyConstraintName: 'FK_order_item_order_box',
  })
  orderBox?: Relation<OrderBox> | null;

  @Column({ type: 'int' })
  variantId!: number;

  // Sizes are taken off sale, never deleted
  @ManyToOne(() => ProductVariant, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'variantId',
    foreignKeyConstraintName: 'FK_order_item_variant',
  })
  variant?: Relation<ProductVariant>;

  @Column({ type: 'varchar', length: 120 })
  productName!: string;

  @Column({ type: 'varchar', length: 120 })
  productUrlName!: string;

  /** e.g. "6×330 מ״ל". */
  @Column({ type: 'varchar', length: 60 })
  sizeLabel!: string;

  @Column({ type: 'int' })
  unitPrice!: number;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({ type: 'int' })
  lineTotal!: number;
}
