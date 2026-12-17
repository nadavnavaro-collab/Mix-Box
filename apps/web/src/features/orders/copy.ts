import type { OrderStatus } from '@mixbox/contracts';

export const ORDERS_COPY = {
  list: {
    title: 'ההזמנות שלי',
    loading: 'טוענים את ההזמנות…',
    itemCount: (count: number) =>
      count === 1 ? 'פריט אחד' : `${count} פריטים`,
    openLabel: (orderNumber: string) => `פירוט ההזמנה ${orderNumber}`,
  },
  status: { CONFIRMED: 'אושרה' } satisfies Record<OrderStatus, string>,
  empty: {
    title: 'עדיין אין הזמנות',
    text: 'כשתזמינו, ההזמנות יופיעו כאן.',
    shop: 'לחנות',
  },
  pages: {
    label: 'עמודים',
    previous: 'הקודם',
    next: 'הבא',
    current: (page: number, count: number) => `עמוד ${page} מתוך ${count}`,
  },
  order: {
    title: (orderNumber: string) => `הזמנה ${orderNumber}`,
    loading: 'טוענים את ההזמנה…',
    boxes: 'בוקסים',
    items: 'מוצרים בודדים',
    customBox: 'בוקס בהתאמה אישית',
    participants: (count: number) => `${count} משתתפים`,
    // ⁦…⁩ isolate "×N" left to right, or RTL shows it as "N×"
    line: (sizeLabel: string, quantity: number) =>
      `${sizeLabel} · ⁦×${quantity}⁩`,
    boxRegular: 'מחיר רגיל',
    boxDiscount: (percent: number) => `הנחת בוקס ${percent}%`,
    boxFinal: 'מחיר הבוקס',
    totals: 'פירוט',
    regular: 'מוצרים',
    discount: 'הנחת בוקס',
    /** The fee row, named for how the order was received. */
    fee: { pickup: 'איסוף עצמי', delivery: 'משלוח' },
    free: 'חינם',
    total: 'סה״כ',
    method: 'אופן קבלה',
    phone: 'טלפון',
    addressKept: 'הכתובת נשמרה כפי שהייתה בזמן ההזמנה.',
    notes: (notes: string) => `הערות לשליח: ${notes}`,
    back: 'להזמנות שלי',
  },
} as const;
