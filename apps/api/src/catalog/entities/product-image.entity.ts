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
import { ImageLicense } from '@mixbox/contracts';
import { Product } from './product.entity';
import { ProductVariant } from './product-variant.entity';

/**
 * A licensed photo of a product (all sizes) or of one size — exactly one of
 * productId / variantId is set. `imageOrder` 0 is the main image.
 */
@Entity('product_image')
@Check(
  'CHK_product_image_one_owner',
  'num_nonnulls("productId", "variantId") = 1',
)
@Check('CHK_product_image_order', '"imageOrder" >= 0')
@Index('UQ_product_image_product_order', ['productId', 'imageOrder'], {
  unique: true,
  where: '"productId" IS NOT NULL',
})
@Index('UQ_product_image_variant_order', ['variantId', 'imageOrder'], {
  unique: true,
  where: '"variantId" IS NOT NULL',
})
export class ProductImage {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int', nullable: true })
  productId!: number | null;

  @ManyToOne(() => Product, (product) => product.images, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'productId' })
  product!: Relation<Product> | null;

  @Column({ type: 'int', nullable: true })
  variantId!: number | null;

  @ManyToOne(() => ProductVariant, (variant) => variant.images, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'variantId' })
  variant!: Relation<ProductVariant> | null;

  /** Public path of the file, e.g. /products/cola.jpg */
  @Column({ type: 'varchar', length: 200, unique: true })
  path!: string;

  @Column({ type: 'varchar', length: 500 })
  sourceUrl!: string;

  @Column({ type: 'varchar', length: 200 })
  author!: string;

  @Column({ type: 'enum', enum: ImageLicense, enumName: 'image_license' })
  license!: ImageLicense;

  @Column({ type: 'int', default: 0 })
  imageOrder!: number;
}
