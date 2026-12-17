import {
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  DELIVERY_NOTES_MAX_LENGTH,
  FLOOR_MAX_LENGTH,
  APARTMENT_MAX_LENGTH,
  FULFILLMENT_METHODS,
  FulfillmentMethod,
  OrderStatus,
  PHONE_MAX_LENGTH,
  STREET_MAX_LENGTH,
} from '@mixbox/contracts';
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
  Unique,
} from 'typeorm';
import { User } from '../../users/user.entity';

/**
 * A placed order. Everything shown later is a snapshot taken when it was
 * placed (amounts, the address, the phone), so a later change to the
 * catalog or the profile never alters history.
 */
@Entity('order')
@Unique('UQ_order_number', ['orderNumber'])
// A key is the customer's own: another customer's same key is no conflict
@Unique('UQ_order_user_idempotency_key', ['userId', 'idempotencyKey'])
@Index('IDX_order_user_created_at', ['userId', 'createdAt'])
// A delivery has the three address fields; a pickup has no address at all
@Check(
  'CHK_order_address',
  `("method" = 'delivery' AND num_nulls("city", "street", "buildingNumber") = 0) OR ("method" = 'pickup' AND num_nulls("city", "street", "buildingNumber", "apartment", "floor", "deliveryNotes") = 6)`,
)
@Check(
  'CHK_order_amounts',
  '"regularTotal" >= 0 AND "discount" >= 0 AND "deliveryFee" >= 0 AND "discount" <= "regularTotal" AND "total" = "regularTotal" - "discount" + "deliveryFee"',
)
@Check('CHK_order_request_hash', `"requestHash" ~ '^[0-9a-f]{64}$'`)
// The same digits-only rule as registration: 10 for a mobile, 9 for a landline
@Check('CHK_order_phone', `"phone" ~ '^(05[0-9]{8}|0[23489][0-9]{7})$'`)
export class Order {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  /** Shown as `MX-<n>`; an identity from `ORDER_NUMBER_START`, so numbers never repeat. */
  @Column({ type: 'int', generated: 'identity', generatedIdentity: 'ALWAYS' })
  orderNumber!: number;

  @Column({ type: 'uuid' })
  userId!: string;

  // Orders are history: a user with orders is soft-deleted, never removed
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_order_user' })
  user?: Relation<User>;

  /** The client's `Idempotency-Key`, unique per customer: a second submit finds this order instead of placing another. */
  @Column({ type: 'uuid' })
  idempotencyKey!: string;

  /** SHA-256 (hex) of the normalized request: a replay of the key with another body is refused. */
  @Column({ type: 'char', length: 64 })
  requestHash!: string;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status',
    default: OrderStatus.CONFIRMED,
  })
  status!: OrderStatus;

  @Column({
    type: 'enum',
    enum: FULFILLMENT_METHODS,
    enumName: 'fulfillment_method',
  })
  method!: FulfillmentMethod;

  @Column({ type: 'varchar', length: PHONE_MAX_LENGTH })
  phone!: string;

  @Column({ type: 'varchar', length: CITY_MAX_LENGTH, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: STREET_MAX_LENGTH, nullable: true })
  street!: string | null;

  @Column({
    type: 'varchar',
    length: BUILDING_NUMBER_MAX_LENGTH,
    nullable: true,
  })
  buildingNumber!: string | null;

  @Column({ type: 'varchar', length: APARTMENT_MAX_LENGTH, nullable: true })
  apartment!: string | null;

  @Column({ type: 'varchar', length: FLOOR_MAX_LENGTH, nullable: true })
  floor!: string | null;

  @Column({
    type: 'varchar',
    length: DELIVERY_NOTES_MAX_LENGTH,
    nullable: true,
  })
  deliveryNotes!: string | null;

  /** Agorot, before box discounts. */
  @Column({ type: 'int' })
  regularTotal!: number;

  /** Σ of the boxes' discounts, in agorot. */
  @Column({ type: 'int' })
  discount!: number;

  @Column({ type: 'int' })
  deliveryFee!: number;

  /** What was paid: regular − discount + delivery fee. */
  @Column({ type: 'int' })
  total!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
