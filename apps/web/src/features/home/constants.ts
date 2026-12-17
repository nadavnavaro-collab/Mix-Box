import { cva, type VariantProps } from 'class-variance-authority';
import { routes } from '../../lib/routes';
import { HOME_COPY } from './copy';

/** A Home section heading: one size everywhere on the page. */
export const sectionTitle = cva('m-0 font-extrabold', {
  variants: {
    size: { lg: 'text-headline sm:text-display', md: 'text-section' },
    align: { start: '', center: 'text-center' },
  },
  defaultVariants: { size: 'lg', align: 'start' },
});

/** Box cards take turns on these tile colours. */
export const boxCardVariants = cva(
  'flex flex-col gap-3.5 rounded-card border border-brand/12 p-5 transition hover:-translate-y-1 hover:shadow-card',
  {
    variants: {
      tile: {
        violet: 'bg-tile-drinks',
        lilac: 'bg-line-strong',
        pink: 'bg-tile-games',
        yellow: 'bg-tile-snacks',
      },
    },
  },
);
export type BoxTile = NonNullable<VariantProps<typeof boxCardVariants>['tile']>;
export const BOX_TILE_ORDER: readonly BoxTile[] = [
  'violet',
  'lilac',
  'pink',
  'yellow',
];
export const boxTile = (index: number): BoxTile =>
  BOX_TILE_ORDER[index % BOX_TILE_ORDER.length];

export const infoCardVariants = cva(
  'flex flex-col gap-3 rounded-card p-8 sm:p-10',
  {
    variants: {
      tone: {
        brand: 'bg-brand text-white',
        pink: 'bg-tile-games text-ink',
      },
    },
  },
);
export const infoEyebrowVariants = cva('text-body font-semibold', {
  variants: { tone: { brand: 'text-white/90', pink: 'text-promo-ink' } },
});

/** The popular categories, by their shop urlName. */
export const CATEGORY_CHIPS = [
  { urlName: 'soft-drinks', label: HOME_COPY.categories.drinks },
  { urlName: 'snacks', label: HOME_COPY.categories.snacks },
  { urlName: 'party-games', label: HOME_COPY.categories.games },
  { urlName: 'essentials', label: HOME_COPY.categories.essentials },
] as const;

/** Both ways into Build Your Box: the quick pick (default tab) and the words tab. */
export const BUILD_OPTIONS = [
  { ...HOME_COPY.how.pick, to: routes.buildYourBox(), icon: 'pick' },
  { ...HOME_COPY.how.words, to: routes.buildYourBox({ tab: 'ai' }), icon: 'words' },
] as const;

export const HERO_MEDIA = {
  video: '/home/hero.mp4',
  poster: '/home/hero-poster.jpg',
} as const;
