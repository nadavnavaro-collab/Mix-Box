import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { Box } from '../../boxes/entities/box.entity';

/**
 * The first question of Build Your Box: a kind of night, mapped to one
 * ready-made box (and maybe another to offer instead). Data, not code: a new
 * event type or a new mapping is a row. Shown in id order; taken off with
 * isActive, never deleted.
 */
@Entity('event_type')
@Check(
  'CHK_event_type_alternative',
  '"alternativeBoxId" IS NULL OR "alternativeBoxId" <> "boxId"',
)
export class EventType {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'varchar', length: 80, unique: true })
  urlName!: string;

  /** The choice, in Hebrew, e.g. "ערב חברים". */
  @Column({ type: 'varchar', length: 80 })
  title!: string;

  /** Why its box fits, one line from the approved design. */
  @Column({ type: 'varchar', length: 300 })
  reason!: string;

  @Column({ type: 'int' })
  boxId!: number;

  /** A box can't be removed while an event type points at it. */
  @ManyToOne(() => Box, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'boxId' })
  box!: Relation<Box>;

  @Column({ type: 'int', nullable: true })
  alternativeBoxId!: number | null;

  /** Removing the alternative box only drops the offer. */
  @ManyToOne(() => Box, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'alternativeBoxId' })
  alternativeBox!: Relation<Box> | null;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;
}
