import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { Box } from '../../boxes/entities/box.entity';
import { Cart } from './cart.entity';

/**
 * A box in the cart: what the shopper chose, not its recipe, so a later
 * change to the ready-made box never changes it. No quantity: two of the
 * same box are two rows, each full (and discounted) on its own.
 */
@Entity('cart_box')
@Index('IDX_cart_box_cart', ['cartId'])
@Check('CHK_cart_box_participants', '"participants" >= 1')
export class CartBox {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int' })
  cartId!: number;

  @ManyToOne(() => Cart, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cartId', foreignKeyConstraintName: 'FK_cart_box_cart' })
  cart?: Relation<Cart>;

  /** The ready-made box it started from; null for a box built from scratch. */
  @Column({ type: 'int', nullable: true })
  boxId!: number | null;

  @ManyToOne(() => Box, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'boxId', foreignKeyConstraintName: 'FK_cart_box_box' })
  box?: Relation<Box> | null;

  /** The box's own minimum (and fixed count) is checked by the service. */
  @Column({ type: 'int' })
  participants!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
