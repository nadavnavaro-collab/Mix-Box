import type { BoxGroup } from '@mixbox/contracts';
import { formatPrice } from '../../lib/format-price';

/** "the last game", "the last drink"…: what the remove warning names. */
const LAST_OF_GROUP = {
  DRINKS: 'המשקה האחרון',
  SNACKS: 'הנשנוש האחרון',
  GAMES: 'המשחק האחרון',
  ESSENTIALS: 'האביזר האחרון',
} as const satisfies Record<BoxGroup, string>;

/** Every string of the box editor. */
export const BOX_EDITOR_COPY = {
  line: {
    or: 'או:',
    option: (name: string, agorot: number) =>
      `${name} · ${formatPrice(agorot)}`,
    optionLabel: (name: string, agorot: number) =>
      `להשלים את השאר עם ${name}, ${formatPrice(agorot)}`,
    replace: 'החלפה',
    closeReplace: 'סגירה',
    replaceLabel: (name: string) => `החלפת ${name}`,
    closeReplaceLabel: (name: string) => `סגירת החלופות ל${name}`,
    replaceWith: (name: string) => `להחליף את ${name} ב:`,
    alternativeLabel: (name: string, size: string) => `להחליף ב${name} ${size}`,
    pick: 'בחירה',
    noAlternatives: 'אין כרגע מוצר חלופי זמין מאותה קטגוריה.',
    loadingAlternatives: 'טוענים חלופות…',
    remove: 'הסרה',
    removeLabel: (name: string) => `להסיר את ${name} מהבוקס`,
  },
  removeWarning: {
    title: (group: BoxGroup, percent: number) =>
      `הסרת ${LAST_OF_GROUP[group]} תבטל את ההנחה של ${percent}% על הבוקס`,
    text: 'כדי לקבל הנחה צריך לפחות פריט אחד מכל קבוצה: שתייה, נשנושים, משחקים ואביזרים.',
    confirm: 'להסיר בכל זאת',
    cancel: 'להשאיר בבוקס',
  },
  add: {
    open: 'הוספה',
    openLabel: (groupLabel: string) => `הוספת ${groupLabel}`,
    title: (groupLabel: string) => `עוד ${groupLabel} שאפשר להוסיף`,
    close: 'סגירה',
    add: 'הוספה',
    addLabel: (name: string, size: string) => `להוסיף ${name} ${size} לבוקס`,
    loading: 'טוענים מוצרים…',
    noMore: 'כל המוצרים הזמינים בקבוצה כבר בבוקס.',
    toShop: 'לקטלוג המלא',
  },
  box: {
    emptyGroup: 'הקבוצה ריקה — אין הנחת בוקס',
    backToPacked: 'החזרה לבוקס המומלץ',
    notices: 'שימו לב',
  },
  summary: {
    title: 'סיכום הבוקס',
    regular: 'מחיר רגיל',
    discount: (percent: number) => `הנחת בוקס ${percent}%`,
    final: 'מחיר סופי',
    next: (add: number, percent: number) =>
      `עוד ${formatPrice(add)} ל־${percent}% הנחה`,
    notFull:
      'הבוקס לא מלא — כדי לקבל הנחה צריך לפחות פריט אחד מכל קבוצה: שתייה, נשנושים, משחקים ואביזרים.',
    updating: 'מעדכנים את המחיר…',
    /** What happened (the Alert's title) and what it means or what to do. */
    failed: {
      title: 'לא הצלחנו לעדכן את המחיר',
      text: 'מוצג המחיר האחרון.',
    },
    /** The first price failed: there is no earlier one to show. */
    failedFirst: {
      title: 'לא הצלחנו לחשב את המחיר',
      text: 'שנו משהו בבוקס או רעננו את הדף כדי לנסות שוב.',
    },
    empty: 'הבוקס ריק.',
    vat: 'המחירים כוללים מע״מ',
  },
} as const;
