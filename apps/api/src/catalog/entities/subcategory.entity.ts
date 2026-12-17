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
import { Category } from './category.entity';
import { Product } from './product.entity';

/** The product type inside a category (e.g. Lager, Mixers). */
@Entity('subcategory')
export class Subcategory {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Index()
  @Column({ type: 'int' })
  categoryId!: number;

  @ManyToOne(() => Category, (category) => category.subcategories, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'categoryId' })
  category!: Relation<Category>;

  @Column({ type: 'varchar', length: 80, unique: true })
  urlName!: string;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @OneToMany(() => Product, (product) => product.subcategory)
  products!: Relation<Product[]>;
}
