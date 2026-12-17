import type { BoxDetail, BoxItem, BoxSummary } from '@mixbox/contracts';
import { variant } from './catalog-fixtures';

/** Boxes data for the web tests. */

export const preGame: BoxSummary = {
  id: 2,
  urlName: 'pre-game',
  name: 'Pre-Game Box',
  title: 'פרה־גיים',
  description: 'כל מה שצריך לפני שיוצאים.',
  imagePath: '/boxes/pre-game.svg',
  fixedParticipants: null,
  fromPrice: 24770,
};

export const dateNight: BoxSummary = {
  ...preGame,
  id: 5,
  urlName: 'date-night',
  name: 'Date Night Box',
  title: 'דייט נייט',
  imagePath: '/boxes/date-night.svg',
  fixedParticipants: 2,
  fromPrice: 26020,
};

/** A summary without its list price: what a packed box repeats about itself. */
const boxFieldsOf = ({ fromPrice: _listPrice, ...box }: BoxSummary) => box;

export const boxItem = (
  fields: Partial<BoxItem> & { productName: string },
): BoxItem => ({
  productId: 1,
  productUrlName: 'cola',
  group: 'DRINKS',
  variant: variant({ id: 1 }),
  sizes: [variant({ id: 1 })],
  image: null,
  packages: 1,
  total: 890,
  content: { amount: 1500, unit: 'ML' },
  ...fields,
});

export const preGameFor = (participants: number): BoxDetail => ({
  ...boxFieldsOf(preGame),
  participants,
  lines: [
    {
      group: 'DRINKS',
      items: [
        boxItem({
          productName: 'מיקס מוקטיילים',
          productUrlName: 'mocktail-mix',
          variant: variant({ id: 9, label: '1 ל׳' }),
          total: 3900,
        }),
      ],
      kept: 1,
      lineTotal: 3900,
      notices: [
        {
          kind: 'ALTERNATIVE',
          productName: 'וודקה',
          replacementName: 'מיקס מוקטיילים',
        },
      ],
      options: [],
    },
    {
      group: 'DRINKS',
      items: [
        boxItem({
          productName: 'קולה',
          packages: participants - 3,
          total: (participants - 3) * 890,
        }),
      ],
      kept: 1,
      lineTotal: (participants - 3) * 890,
      notices: [],
      options: [],
    },
    {
      group: 'SNACKS',
      items: [
        boxItem({
          productId: 4,
          productName: 'במבה',
          group: 'SNACKS',
          productUrlName: 'bamba',
          variant: variant({ id: 4, label: '×4' }),
          packages: 2,
          total: 1980,
        }),
      ],
      kept: 1,
      lineTotal: 1980,
      notices: [],
      options: [],
    },
  ],
  notices: [{ kind: 'OUT_OF_STOCK', productName: 'קשיות קוקטייל' }],
  regularTotal: 26650,
  // No games: not a full box, so no box discount.
  price: {
    percent: 0,
    discount: 0,
    finalPrice: 26650,
    floorApplies: false,
    next: null,
  },
});

/** Ready-made boxes for the web tests (GET /api/boxes). */
export const boxSummary = (
  fields: Partial<BoxSummary> & Pick<BoxSummary, 'id' | 'urlName' | 'name'>,
): BoxSummary => ({
  title: 'ערב',
  description: 'תיאור הבוקס.',
  imagePath: `/boxes/${fields.urlName}.svg`,
  fixedParticipants: null,
  fromPrice: 20000,
  ...fields,
});

export const boxSummaries: BoxSummary[] = [
  boxSummary({
    id: 1,
    urlName: 'friends-night',
    name: 'Friends Night Box',
    title: 'ערב חברים',
    description: 'מפגש עם החבר׳ה.',
    fromPrice: 26880,
  }),
  boxSummary({ id: 2, urlName: 'pre-game', name: 'Pre-Game Box' }),
  boxSummary({ id: 3, urlName: 'beer-pong', name: 'Beer Pong Box' }),
  boxSummary({
    id: 4,
    urlName: 'date-night',
    name: 'Date Night Box',
    fixedParticipants: 2,
    fromPrice: null,
  }),
  boxSummary({ id: 5, urlName: 'game-night', name: 'Game Night Box' }),
];
