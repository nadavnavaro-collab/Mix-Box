import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
  Unique,
} from 'typeorm';
import { numericToNumber } from '../../database/numeric-transformer';
import { Product } from './product.entity';
import { ProductImage } from './product-image.entity';

/**
 * One purchasable size of a product: `itemsPerPack` items of `contentPerItem`
 * (in the product's contentUnit) each. Never deleted — taken off sale instead.
 */
@Entity('product_variant')
@Unique('UQ_product_variant_size', [
  'productId',
  'itemsPerPack',
  'contentPerItem',
])
@Check('CHK_product_variant_items_per_pack', '"itemsPerPack" >= 1')
@Check('CHK_product_variant_content_per_item', '"contentPerItem" > 0')
@Check('CHK_product_variant_price', '"price" >= 0')
@Check('CHK_product_variant_in_stock', '"inStock" >= 0')
export class ProductVariant {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'int' })
  productId!: number;

  @ManyToOne(() => Product, (product) => product.variants, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'productId' })
  product!: Relation<Product>;

  @Column({ type: 'int' })
  itemsPerPack!: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numericToNumber,
  })
  contentPerItem!: number;

  /** In agorot. */
  @Column({ type: 'int' })
  price!: number;

  @Column({ type: 'int' })
  inStock!: number;

  @Column({ type: 'boolean', default: true })
  isForSale!: boolean;

  @OneToMany(() => ProductImage, (image) => image.variant)
  images!: Relation<ProductImage[]>;
}
