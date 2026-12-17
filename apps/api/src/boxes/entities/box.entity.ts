import {
  Check,
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { MIN_PARTICIPANTS } from '@mixbox/contracts';
import { BoxRule } from './box-rule.entity';

/**
 * A ready-made box: a recipe of BoxRules. Sizes, quantities and price are not
 * stored; the box engine packs it for a participant count from the catalog.
 * Taken off the site with isActive, never deleted. Shown in id order.
 */
@Entity('box')
@Check(
  'CHK_box_fixed_participants',
  `"fixedParticipants" IS NULL OR "fixedParticipants" >= ${MIN_PARTICIPANTS}`,
)
export class Box {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'varchar', length: 80, unique: true })
  urlName!: string;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  /** The event, in Hebrew, e.g. "ערב חברים". */
  @Column({ type: 'varchar', length: 80 })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  /** Public path of our own illustration, e.g. /boxes/friends-night.svg */
  @Column({ type: 'varchar', length: 200 })
  imagePath!: string;

  /** Always this many participants (Date Night, Couples Games); null = any count. */
  @Column({ type: 'int', nullable: true })
  fixedParticipants!: number | null;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => BoxRule, (rule) => rule.box)
  rules!: Relation<BoxRule[]>;
}
