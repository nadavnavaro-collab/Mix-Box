import type { BoxGroup } from '@mixbox/contracts';
import { cva } from 'class-variance-authority';

/** Tile colour per box group (approved design); the Record makes a new group a compile error. */
const boxGroupTiles: Record<BoxGroup, string> = {
  DRINKS: 'bg-tile-drinks',
  SNACKS: 'bg-tile-snacks',
  GAMES: 'bg-tile-games',
  ESSENTIALS: 'bg-tile-essentials',
};

export const productTileVariants = cva(
  'relative flex items-center justify-center',
  {
    variants: {
      boxGroup: boxGroupTiles,
      size: {
        thumb: 'size-16 shrink-0 rounded-2xl',
        compact: 'h-32.5 rounded-2xl',
        card: 'h-37.5 rounded-2xl',
        hero: 'h-80 rounded-hero sm:h-115',
      },
    },
  },
);
