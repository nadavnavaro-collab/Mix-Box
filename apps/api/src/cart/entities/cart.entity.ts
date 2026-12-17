import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/user.entity';

/**
 * A customer's cart or a guest's, never both. No prices are stored: every
 * read prices the cart from the catalog as it is now.
 */
@Entity('cart')
@Unique('UQ_cart_user', ['userId'])
@Unique('UQ_cart_guest_token_hash', ['guestTokenHash'])
@Index('IDX_cart_guest_updated_at', ['updatedAt'], {
  where: '"guestTokenHash" IS NOT NULL',
})
@Check('CHK_cart_owner', 'num_nulls("userId", "guestTokenHash") = 1')
export class Cart {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  // Many-to-one with UQ_cart_user: a one-to-one would add a second unique constraint
  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_cart_user' })
  user?: User | null;

  /**
   * SHA-256 (hex) of the guest's `mixbox_cart` cookie, so a leaked table
   * can't open anyone's cart.
   */
  @Column({ type: 'varchar', length: 64, nullable: true })
  guestTokenHash!: string | null;

  /**
   * Touched by every change, explicitly (a change to a line doesn't save this
   * row): a guest cart untouched for `GUEST_CART_DAYS` is gone.
   */
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
