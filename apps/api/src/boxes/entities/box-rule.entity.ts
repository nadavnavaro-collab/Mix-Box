import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
  Unique,
} from 'typeorm';
import { BoxQuantityType } from '@mixbox/contracts';
import { Product } from '../../catalog/entities/product.entity';
import { numericToNumber } from '../../database/numeric-transformer';
import { Box } from './box.entity';

/**
 * One line of a box recipe. It names a product, not a size, so a sold-out
 * size never breaks a box: the engine picks the size. Amounts are in the
 * product's contentUnit (ml, g, pieces).
 */
@Entity('box_rule')
@Unique('UQ_box_rule_product', ['boxId', 'productId'])
@Check('CHK_box_rule_amount', '"amount" > 0')
@Check(
  'CHK_box_rule_max_per_person',
  '"maxPerPerson" IS NULL OR "maxPerPerson" > 0',
)
@Check(
  'CHK_box_rule_group_size',
  `("quantityType" = '${BoxQuantityType.PER_GROUP}') = ("groupSize" IS NOT NULL) AND ("groupSize" IS NULL OR "groupSize" >= 2)`,
)
@Check(
  'CHK_box_rule_alternative',
  '"alternativeProductId" IS NULL OR "alternativeProductId" <> "productId"',
)
export class BoxRule {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int' })
  boxId!: number;

  @ManyToOne(() => Box, (box) => box.rules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boxId' })
  box!: Relation<Box>;

  /** "Which boxes use this product" — the unique key starts with boxId. */
  @Index()
  @Column({ type: 'int' })
  productId!: number;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'productId' })
  product!: Relation<Product>;

  @Column({
    type: 'enum',
    enum: BoxQuantityType,
    enumName: 'box_quantity_type',
  })
  quantityType!: BoxQuantityType;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numericToNumber,
  })
  amount!: number;

  /**
   * A flexible line (soft drinks, snacks) may be filled by another product of
   * its product's subcategory without a notice; a fixed line only by that
   * product, with the out-of-stock rules and notices.
   */
  @Column({ type: 'boolean', default: false })
  isFlexible!: boolean;

  /** Only for PER_GROUP: one `amount` for every groupSize participants. */
  @Column({ type: 'int', nullable: true })
  groupSize!: number | null;

  /** Alcohol cap per participant, same unit as amount; packages may round above it. */
  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericToNumber,
  })
  maxPerPerson!: number | null;

  /** The alcohol-free swap for a viewer without an 18+ declaration. */
  @Column({ type: 'int', nullable: true })
  alternativeProductId!: number | null;

  @ManyToOne(() => Product, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'alternativeProductId' })
  alternativeProduct!: Relation<Product> | null;
}
