import type { BoxGroup } from '@mixbox/contracts';
import { cva } from 'class-variance-authority';

/** Each group's mark: the edge of an item chip and the legend's dot. */
export const GROUP_MARK = {
  DRINKS: { edge: 'border-s-group-drinks', dot: 'bg-group-drinks' },
  SNACKS: { edge: 'border-s-group-snacks', dot: 'bg-group-snacks' },
  GAMES: { edge: 'border-s-group-games', dot: 'bg-group-games' },
  ESSENTIALS: { edge: 'border-s-group-essentials', dot: 'bg-group-essentials' },
} as const satisfies Record<BoxGroup, { edge: string; dot: string }>;

/** The previous / next arrows on the carousel's sides. */
export const arrowVariants = cva(
  'absolute top-1/2 flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-white text-brand shadow-lg',
  {
    variants: {
      side: { start: '-start-3 sm:-start-5', end: '-end-3 sm:-end-5' },
    },
  },
);

export const dotVariants = cva(
  'h-2.5 cursor-pointer rounded-full border-0 transition-all',
  {
    variants: {
      active: { true: 'w-7 bg-brand', false: 'w-2.5 bg-line-strong' },
    },
  },
);

/** A small card under the carousel; picking one chooses its event. */
export const cardVariants = cva(
  'relative flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 bg-white p-3 text-center',
  {
    variants: {
      selected: {
        true: 'border-brand bg-surface',
        false: 'border-line hover:border-brand',
      },
    },
  },
);
