import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { ContentUnit } from '@mixbox/contracts';
import { ProductImage } from './product-image.entity';
import { ProductVariant } from './product-variant.entity';
import { Subcategory } from './subcategory.entity';

/** What is shared by all sizes of a product. Size, price and stock are on ProductVariant. */
@Entity('product')
export class Product {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Index()
  @Column({ type: 'int' })
  subcategoryId!: number;

  @ManyToOne(() => Subcategory, (subcategory) => subcategory.products, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategoryId' })
  subcategory!: Relation<Subcategory>;

  @Column({ type: 'varchar', length: 120, unique: true })
  urlName!: string;

  /** Includes the brand when there is one. */
  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'enum', enum: ContentUnit, enumName: 'content_unit' })
  contentUnit!: ContentUnit;

  /**
   * Adult-themed though not alcohol (a drinking game): a box gives a viewer
   * without an 18+ declaration its alternative, and never uses it as a substitute.
   */
  @Column({ type: 'boolean', default: false })
  isAdultThemed!: boolean;

  @OneToMany(() => ProductVariant, (variant) => variant.product)
  variants!: Relation<ProductVariant[]>;

  @OneToMany(() => ProductImage, (image) => image.product)
  images!: Relation<ProductImage[]>;
}
