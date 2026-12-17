import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { BoxGroup } from '@mixbox/contracts';
import { Subcategory } from './subcategory.entity';

/** A top-level shop category. Shown in `id` order; `isAlcoholic` decides 18+. */
@Entity('category')
export class Category {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'varchar', length: 80, unique: true })
  urlName!: string;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @Column({ type: 'enum', enum: BoxGroup, enumName: 'box_group' })
  boxGroup!: BoxGroup;

  @Column({ type: 'boolean', default: false })
  isAlcoholic!: boolean;

  @OneToMany(() => Subcategory, (subcategory) => subcategory.category)
  subcategories!: Relation<Subcategory[]>;
}
