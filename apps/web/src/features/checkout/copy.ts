import { formatPrice } from '../../lib/format-price';
import type { CardErrorKind, CardValues } from './card';
import type { CheckoutStep } from './checkout-state';
import type {
  FulfillmentErrorKind,
  FulfillmentField,
} from './fulfillment-form';
import type { ChangedCode, OrderFailure } from './order-failure';

/** A message in two parts: what happened (the Alert's title) and what to do. */
export type CheckoutMessage = { title: string; text: string };

/** These all go back to the review, with nothing charged. */
const BACK_TO_REVIEW = 'לא חויבתם. החזרנו אתכם לסקירה עם מה שהשתנה.';

const CHANGED = {
  CART_EMPTY: {
    title: 'הסל ריק, אז אין מה להזמין',
    text: 'לא חויבתם. הוסיפו לסל בוקס או מוצרים כדי להזמין.',
  },
  CART_CHANGED: { title: 'משהו בסל השתנה מאז הסיכום', text: BACK_TO_REVIEW },
  STOCK_CHANGED: { title: 'משהו בסל אזל בזמן התשלום', text: BACK_TO_REVIEW },
} satisfies Record<ChangedCode, CheckoutMessage>;

/** An empty field says what to write in it, not just "required". */
const FULFILLMENT_REQUIRED = {
  city: 'כתבו את העיר למשלוח',
  street: 'כתבו את שם הרחוב',
  buildingNumber: 'כתבו מספר בניין',
  apartment: 'כתבו מספר דירה',
  floor: 'כתבו קומה',
  notes: 'כתבו הערה לשליח',
  phone: 'כתבו מספר טלפון',
} satisfies Record<FulfillmentField, string>;

const FULFILLMENT_ERRORS = {
  tooLong: 'הטקסט ארוך מדי, קצרו אותו',
  phone: 'מספר טלפון לא תקין, למשל 050-1234567',
} satisfies Record<Exclude<FulfillmentErrorKind, 'required'>, string>;

const CARD_REQUIRED = {
  number: 'כתבו את מספר הכרטיס',
  expiry: 'כתבו את התוקף',
  cvv: 'כתבו את ה־CVV',
} satisfies Record<keyof CardValues, string>;

const CARD_ERRORS = {
  cardNumber: 'מספר כרטיס לא תקין, בדקו את הספרות',
  expiry: 'תוקף לא תקין, למשל 12/28',
  expired: 'תוקף הכרטיס עבר, נסו כרטיס אחר',
  cvv: 'CVV של 3 או 4 ספרות',
} satisfies Record<Exclude<CardErrorKind, 'required'>, string>;

/** Why the payment didn't go through, in the customer's words. */
function failure(orderFailure: OrderFailure): CheckoutMessage {
  switch (orderFailure.kind) {
    case 'changed':
      return CHANGED[orderFailure.code];
    case 'total-changed':
      return {
        title: 'הסכום השתנה מאז שבדקתם',
        text: `היה ${formatPrice(orderFailure.was)}, עכשיו ${formatPrice(orderFailure.now)}. לא חויבתם. בדקו את הסיכום ונסו שוב.`,
      };
    case 'refused':
      return orderFailure.code === 'IDEMPOTENCY_KEY_MISMATCH'
        ? {
            title: 'ניסיון תשלום קודם נשלח עם פרטים אחרים',
            text: 'בדקו בהזמנות שלי שההזמנה לא התקבלה כבר, ואז נסו שוב.',
          }
        : { title: 'חלק מהפרטים לא התקבלו', text: 'בדקו אותם ונסו שוב.' };
    case 'not-answered':
      return {
        title: 'התשלום לא הושלם',
        text: 'לא הצלחנו לקבל תשובה. אפשר לנסות שוב.',
      };
  }
}

export const CHECKOUT_COPY = {
  title: 'תשלום',
  loading: 'בודקים מלאי ומחירים…',
  stepsLabel: 'שלבי התשלום',
  steps: {
    review: 'סקירה',
    fulfillment: 'משלוח',
    summary: 'סיכום',
    payment: 'תשלום',
  } satisfies Record<CheckoutStep, string>,
  /** For screen readers, beside the step's number. */
  stepDone: 'הושלם',
  empty: {
    title: 'הסל ריק',
    text: 'כדי להזמין, הוסיפו בוקס או מוצרים לסל.',
    buildBox: 'בנו לי בוקס',
    shop: 'לחנות',
  },
  /** The cart is empty after a payment that got no answer. */
  maybePlaced: {
    title: 'ייתכן שההזמנה כבר התקבלה',
    text: 'תשלום קודם לא קיבל תשובה, והסל ריק עכשיו. בדקו בהזמנות שלי אם ההזמנה נוצרה לפני שמזמינים שוב.',
    orders: 'להזמנות שלי',
  },
  review: {
    title: 'סקירת ההזמנה',
    allAvailable: 'בדקנו מלאי ומחירים — הכל זמין.',
    changesTitle: 'מה השתנה',
    changesIntro: 'בדקנו מלאי ומחירים. מאז שראיתם את הסל:',
    priceChanged: (name: string, was: number, now: number) =>
      `${name}: ${formatPrice(was)} ← עכשיו ${formatPrice(now)}`,
    gone: (name: string) => `${name}: כבר לא בסל`,
    total: 'הסכום הכולל',
    blocked: 'אי אפשר להמשיך לתשלום עד שאלה יסודרו בסל:',
    backToCart: 'חזרה לסל',
    // ⁦…⁩ isolate "×N" left to right, or RTL shows it as "N×"
    quantity: (count: number) => `⁦×${count}⁩`,
    participants: (count: number) => `${count} משתתפים`,
    customBox: 'בוקס בהתאמה אישית',
    hiddenItem: 'מוצר שדורש אישור גיל',
    next: 'המשך למשלוח',
  },
  fulfillment: {
    title: 'איך תרצו לקבל?',
    intro: 'איסוף עצמי הוא חינם. משלוח עד הבית הוא תוספת אופציונלית.',
    methodLabel: 'אופן קבלה',
    pickup: 'איסוף עצמי',
    pickupNote: (point: string) => `חינם · ${point}`,
    pickupPoint: (point: string) => `נקודת האיסוף: ${point}`,
    pickupText: 'בלי דמי משלוח ובלי צורך בכתובת. נשלח הודעה כשההזמנה מוכנה.',
    delivery: '+ הוספת משלוח עד הבית',
    deliveryFee: (fee: number, above: number) =>
      `+${formatPrice(fee)} · חינם בהזמנה מעל ${formatPrice(above)}`,
    deliveryFree: (above: number) =>
      `חינם בהזמנה הזו (מעל ${Math.round(above / 100)} ₪)`,
    freeHint: (missing: number) =>
      `הוסיפו לסל מעל ${formatPrice(missing)} והמשלוח חינם.`,
    addressTitle: 'כתובת למשלוח',
    city: 'עיר',
    street: 'רחוב',
    buildingNumber: 'מספר בניין',
    apartment: 'דירה',
    floor: 'קומה',
    notes: 'הערות לשליח',
    saveAddress: 'לשמור את הכתובת לפעם הבאה',
    phone: 'טלפון ליצירת קשר',
    phonePlaceholder: '050-1234567',
    next: 'המשך לסיכום',
  },
  /** Why a fulfillment field was refused, in words that say what to do. */
  fieldError: (field: FulfillmentField, kind: FulfillmentErrorKind) =>
    kind === 'required'
      ? FULFILLMENT_REQUIRED[field]
      : FULFILLMENT_ERRORS[kind],
  summary: {
    title: 'סיכום לפני תשלום',
    method: 'אופן קבלה',
    phone: 'טלפון',
    marketingConsent: 'אשמח לקבל עדכונים ומבצעים מ־MIXBOX (לא חובה)',
    next: 'המשך לתשלום',
    change: 'שינוי פרטי משלוח',
  },
  payment: {
    title: 'תשלום',
    simulated: 'תשלום מדומה — לא יבוצע חיוב אמיתי.',
    number: 'מספר כרטיס',
    expiry: 'תוקף (MM/YY)',
    cvv: 'CVV',
    pay: (total: number) => `תשלום ${formatPrice(total)}`,
    paying: 'מעבדים את ההזמנה…',
    locks: 'הכפתור ננעל אחרי לחיצה, כך שלא תיווצר הזמנה כפולה.',
  },
  /** Why a card field was refused, in words that say what to do. */
  cardError: (field: keyof CardValues, kind: CardErrorKind) =>
    kind === 'required' ? CARD_REQUIRED[field] : CARD_ERRORS[kind],
  failure,
  totals: {
    title: 'סיכום הזמנה',
    heading: 'ההזמנה שלכם',
    regular: 'מוצרים (מחיר רגיל)',
    discount: 'הנחת בוקס',
    pickup: 'איסוף עצמי',
    delivery: 'משלוח',
    free: 'חינם',
    total: 'סה״כ לתשלום',
    note: 'המחירים כוללים מע״מ · המחירים והמלאי נבדקים שוב לפני האישור',
  },
  placed: {
    title: 'ההזמנה התקבלה!',
    number: 'מספר הזמנה',
    orders: 'להזמנות שלי',
    shop: 'חזרה לחנות',
  },
} as const;
