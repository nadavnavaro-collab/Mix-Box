import type {
  AddressInput,
  BoxGroup,
  BoxNotice,
  BoxNoticeKind,
  FulfillmentMethod,
} from '@mixbox/contracts';
import { formatPrice } from '../lib/format-price';

/** Wording of the product pieces shared by every feature. */
export const PRODUCT_COPY = {
  ageTag: '18+',
  inStock: 'במלאי',
  soldOut: 'אזל מהמלאי',
  fromPrice: 'החל מ־',
  addToCart: 'הוספה לסל',
  addingToCart: 'מוסיפים לסל…',
  addedToCart: 'נוסף לסל',
  toCart: 'לצפייה בסל',
  toProduct: (name: string) => `לעמוד המוצר: ${name}`,
  chooseSize: (name: string) => `בחירת גודל: ${name}`,
  soldOutSize: (label: string) => `${label} — אזל מהמלאי`,
} as const;

/** Wording of the − / + control (the box editor now, the cart later). */
export const QUANTITY_COPY = {
  more: (name: string) => `להוסיף ${name}`,
  less: (name: string) => `להוריד ${name}`,
  count: (count: number) => (count === 1 ? 'יחידה אחת' : `${count} יחידות`),
  onlyLeft: (count: number) =>
    count === 1 ? 'רק יחידה אחת זמינה' : `רק ${count} יחידות זמינות`,
} as const;

type NoticeText = (notice: BoxNotice) => string;

/** Why a line differs from the recipe; the Record makes a new kind a compile error. */
const NOTICES = {
  ALTERNATIVE: ({ productName, replacementName }) =>
    `${replacementName ?? 'חלופה בלי אלכוהול'} במקום ${productName}, כי לא הצהרתם שאתם בני 18 ומעלה.`,
  LEFT_OUT: ({ productName }) =>
    `${productName} לא נכלל, כי הוא מיועד לבני 18 ומעלה.`,
  SUBSTITUTED: ({ productName, replacementName }) =>
    `לא היה מספיק ${productName} במלאי, אז השלמנו עם ${replacementName ?? 'מוצר דומה'}.`,
  SIZE_CHANGED: ({ productName }) =>
    `לא היה מספיק ${productName} בגודל הרגיל, אז השלמנו בגדלים אחרים.`,
  ROUNDED_UP: ({ productName }) =>
    `עיגלנו את ${productName} לבקבוק שלם, אז יש קצת יותר בגלל מספר המשתתפים. מה שנשאר אפשר לשמור לערב הבא.`,
  SHORT: ({ productName }) =>
    `לא היה מספיק ${productName} במלאי, אז בבוקס יש פחות מהרגיל.`,
  OUT_OF_STOCK: ({ productName }) => `${productName} אזל מהמלאי.`,
  MISSING: ({ productName }) =>
    `${productName} אזל, ואין לו כרגע תחליף מאותו סוג.`,
} satisfies Record<BoxNoticeKind, NoticeText>;

/** Wording of the box pieces shared by the box page and the questionnaire. */
export const BOX_COPY = {
  participants: {
    step: 'שלב 2 מתוך 2',
    title: 'כמה אנשים מגיעים?',
    unit: 'משתתפים',
    add: 'להוסיף משתתף',
    remove: 'להוריד משתתף',
    count: (count: number) => `${count} משתתפים`,
    fixed: (count: number) => `הבוקס הזה מיועד ל־${count} משתתפים.`,
  },
  result: {
    loading: 'אורזים את הבוקס…',
    ready: 'הבוקס שלכם מוכן',
    heading: (title: string, participants: number) =>
      `${title} · ${participants} משתתפים`,
    emptyGroup: 'אין כרגע פריטים בקבוצה הזו.',
    noticesTitle: 'שימו לב',
    quantity: (packages: number) => `כמות: ${packages}`,
    unitPrice: (agorot: number) => `${formatPrice(agorot)} ליחידה`,
  },
  summary: {
    title: 'סיכום הבוקס',
    regular: 'מחיר רגיל',
    discount: (percent: number) => `הנחת בוקס ${percent}%`,
    final: 'מחיר סופי',
    vat: 'המחירים כוללים מע״מ',
  },
  groups: {
    DRINKS: 'שתייה',
    SNACKS: 'נשנושים',
    GAMES: 'משחקים',
    ESSENTIALS: 'אביזרים',
  } satisfies Record<BoxGroup, string>,
  notice: (notice: BoxNotice) => NOTICES[notice.kind](notice),
} as const;

/** An address as checkout takes it and an order keeps it; the courier's parts are optional. */
export type AddressLineParts = AddressInput & {
  apartment?: string | null;
  floor?: string | null;
};

/** Wording of how an order is received, shared by checkout and the order history. */
export const FULFILLMENT_COPY = {
  method: {
    pickup: 'איסוף עצמי',
    delivery: 'משלוח עד הבית',
  } satisfies Record<FulfillmentMethod, string>,
  /** "דיזנגוף 120, דירה 8, קומה 3, תל אביב" */
  addressLine: ({
    city,
    street,
    buildingNumber,
    apartment,
    floor,
  }: AddressLineParts) =>
    [
      `${street} ${buildingNumber}`,
      apartment ? `דירה ${apartment}` : '',
      floor ? `קומה ${floor}` : '',
      city,
    ]
      .filter(Boolean)
      .join(', '),
} as const;
