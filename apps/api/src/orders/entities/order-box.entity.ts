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
import { Box } from '../../boxes/entities/box.entity';
import { Order } from './order.entity';

/** A box as it was ordered, with its price and discount frozen. */
@Entity('order_box')
@Index('IDX_order_box_order', ['orderId'])
@Check('CHK_order_box_participants', '"participants" >= 1')
@Check(
  'CHK_order_box_amounts',
  '"regularTotal" >= 0 AND "discount" >= 0 AND "discountRate" BETWEEN 0 AND 100 AND "finalTotal" = "regularTotal" - "discount"',
)
export class OrderBox {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int' })
  orderId!: number;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'orderId',
    foreignKeyConstraintName: 'FK_order_box_order',
  })
  order?: Relation<Order>;

  /** The ready-made box it started from; null for a box built from scratch. */
  @Column({ type: 'int', nullable: true })
  boxId!: number | null;

  // Boxes are deactivated, never deleted
  @ManyToOne(() => Box, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'boxId', foreignKeyConstraintName: 'FK_order_box_box' })
  box?: Relation<Box> | null;

  /** The ready-made box's title then; null for one built from scratch (the web app names it). */
  @Column({ type: 'varchar', length: 80, nullable: true })
  title!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  imagePath!: string | null;

  @Column({ type: 'int' })
  participants!: number;

  @Column({ type: 'int' })
  regularTotal!: number;

  /** Percent; 0 when the box wasn't full. */
  @Column({ type: 'int' })
  discountRate!: number;

  @Column({ type: 'int' })
  discount!: number;

  @Column({ type: 'int' })
  finalTotal!: number;
}
