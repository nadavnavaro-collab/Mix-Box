import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Box } from './box.entity';

/**
 * A box's "from" price for the box list, per viewer (alcohol or its
 * alternatives). Computed by `refreshBoxPrices` when a recipe, stock or
 * prices change — the seed today — so a list request only reads it instead
 * of running the engine for every box.
 */
@Entity('box_price')
export class BoxPrice {
  @PrimaryColumn({ type: 'int' })
  boxId!: number;

  @ManyToOne(() => Box, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boxId' })
  box!: Relation<Box>;

  /** For a viewer with an 18+ declaration. */
  @PrimaryColumn({ type: 'boolean' })
  adult!: boolean;

  @Column({ type: 'int' })
  participants!: number;

  /** In agorot. */
  @Column({ type: 'int' })
  regularTotal!: number;

  /**
   * The box came out full (see `isFullBox`): a fact of packing, not a price.
   * The discount is applied on read by `boxPrice`, so a change to the tiers
   * or the floor in `libs/pricing` needs no reseed.
   */
  @Column({ type: 'boolean' })
  full!: boolean;

  @UpdateDateColumn({ type: 'timestamptz' })
  computedAt!: Date;
}
