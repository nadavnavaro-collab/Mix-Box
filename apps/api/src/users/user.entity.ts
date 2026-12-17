import {
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PHONE_MAX_LENGTH,
  STREET_MAX_LENGTH,
  UserRole,
} from '@mixbox/contracts';
import {
  Check,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

/**
 * The business user. Supabase Auth owns the identity (email, password,
 * sessions); this row owns what the shop needs about the customer, and every
 * order, cart and favorite points to its `id`, never to the Supabase id.
 */
@Entity('users')
@Unique('UQ_users_supabase_user_id', ['supabaseUserId'])
@Check(
  'CHK_users_address',
  'num_nulls("city", "street", "buildingNumber") IN (0, 3)',
)
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** The only link to the Supabase identity: a logical one, not a foreign key (another database). */
  @Column({ type: 'uuid' })
  supabaseUserId!: string;

  /**
   * A copy for display, stored lowercase. Supabase owns the email's
   * uniqueness, so there is no index here: after a soft delete the same
   * address may sign up again as a new row.
   */
  @Column({ type: 'varchar', length: EMAIL_MAX_LENGTH })
  email!: string;

  /** Written only by our server; a role inside a token is never read. */
  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'user_role',
    default: UserRole.CUSTOMER,
  })
  role!: UserRole;

  @Column({ type: 'varchar', length: NAME_MAX_LENGTH })
  firstName!: string;

  @Column({ type: 'varchar', length: NAME_MAX_LENGTH })
  lastName!: string;

  /** Digits only: 9 for a landline, 10 for a mobile. */
  @Column({ type: 'varchar', length: PHONE_MAX_LENGTH, nullable: true })
  phone!: string | null;

  @Column({ type: 'varchar', length: CITY_MAX_LENGTH, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: STREET_MAX_LENGTH, nullable: true })
  street!: string | null;

  /** Room for a letter, e.g. "12א". */
  @Column({
    type: 'varchar',
    length: BUILDING_NUMBER_MAX_LENGTH,
    nullable: true,
  })
  buildingNumber!: string | null;

  /** Asked at checkout, never pre-checked, never required. */
  @Column({ type: 'boolean', default: false })
  marketingConsent!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  /** Soft delete: the row stays for past orders; finders leave it out. */
  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
