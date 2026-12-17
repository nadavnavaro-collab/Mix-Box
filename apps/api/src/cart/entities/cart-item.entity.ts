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
import { ProductVariant } from '../../catalog/entities/product-variant.entity';
import { CartBox } from './cart-box.entity';
import { Cart } from './cart.entity';

/**
 * One size in the cart, loose or in a box, as an order item will be.
 * `quantity` is packages. A loose size has one line per cart (adding sums
 * into it); a box has each size once.
 */
@Entity('cart_item')
@Check('CHK_cart_item_quantity', '"quantity" >= 1')
@Index('IDX_cart_item_cart', ['cartId'])
@Index('UQ_cart_item_loose_variant', ['cartId', 'variantId'], {
  unique: true,
  where: '"cartBoxId" IS NULL',
})
@Index('UQ_cart_item_box_variant', ['cartBoxId', 'variantId'], {
  unique: true,
})
export class CartItem {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int' })
  cartId!: number;

  @ManyToOne(() => Cart, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cartId', foreignKeyConstraintName: 'FK_cart_item_cart' })
  cart?: Relation<Cart>;

  /** Null for a loose item. */
  @Column({ type: 'int', nullable: true })
  cartBoxId!: number | null;

  @ManyToOne(() => CartBox, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({
    name: 'cartBoxId',
    foreignKeyConstraintName: 'FK_cart_item_cart_box',
  })
  cartBox?: Relation<CartBox> | null;

  @Column({ type: 'int' })
  variantId!: number;

  /** Sizes are taken off sale, never deleted, so a cart line always resolves. */
  @ManyToOne(() => ProductVariant, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'variantId',
    foreignKeyConstraintName: 'FK_cart_item_variant',
  })
  variant?: Relation<ProductVariant>;

  @Column({ type: 'int' })
  quantity!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
