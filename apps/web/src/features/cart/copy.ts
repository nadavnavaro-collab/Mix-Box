import {
  type CartBoxIssue,
  type CartIssue,
  CartIssueCode,
  MAX_CART_BOXES,
} from '@mixbox/contracts';
import { formatPrice } from '../../lib/format-price';

const onlyLeft = (count: number) =>
  count === 1 ? 'נשארה רק יחידה אחת במלאי' : `נשארו רק ${count} במלאי`;

/** Why a line can't be bought as it is; the Record makes a new code a compile error. */
const ISSUES = {
  [CartIssueCode.UNAVAILABLE]: () => 'המוצר כבר לא נמכר',
  [CartIssueCode.OUT_OF_STOCK]: () => 'אזל מהמלאי',
  [CartIssueCode.LOW_STOCK]: (issue) =>
    onlyLeft('available' in issue ? issue.available : 0),
  [CartIssueCode.NEEDS_AGE]: () => 'דורש אישור גיל 18+',
} satisfies Record<CartIssueCode, (issue: CartIssue) => string>;

const issue = (cartIssue: CartIssue) => ISSUES[cartIssue.code](cartIssue);

const REMOVE_TO_GO_ON = 'הסירו אותו מהסל כדי להמשיך.';

/** What the customer can do about a line's issue, under it. */
const ISSUE_FIXES = {
  [CartIssueCode.UNAVAILABLE]: REMOVE_TO_GO_ON,
  [CartIssueCode.OUT_OF_STOCK]: REMOVE_TO_GO_ON,
  [CartIssueCode.LOW_STOCK]: 'הקטינו את הכמות כדי להמשיך.',
  [CartIssueCode.NEEDS_AGE]: REMOVE_TO_GO_ON,
} satisfies Record<CartIssueCode, string>;

export const CART_COPY = {
  header: {
    link: 'סל',
    label: (count?: number) => {
      if (count === undefined) return 'סל הקניות';
      return count === 1
        ? 'סל הקניות · פריט אחד'
        : `סל הקניות · ${count} פריטים`;
    },
  },
  page: {
    title: 'סל הקניות',
    loading: 'טוענים את הסל…',
    boxes: 'בוקסים',
    items: 'מוצרים בודדים',
  },
  empty: {
    title: 'הסל ריק',
    text: 'אפשר להתחיל מבוקס מוכן, או לבחור מוצרים בחנות.',
    buildBox: 'בנו בוקס',
    shop: 'לחנות',
  },
  box: {
    customTitle: 'בוקס בהתאמה אישית',
    participants: (count: number) => `${count} משתתפים`,
    items: (title: string) => `הפריטים ב${title}`,
    regular: 'מחיר רגיל',
    discount: (percent: number) => `הנחת בוקס ${percent}%`,
    final: 'מחיר הבוקס',
    /** The title of the box's one warning, above its issues. */
    issuesTitle: 'יש בבוקס מה לסדר',
    checkoutWaits: 'עד שזה יסודר, אי אפשר לעבור עם הבוקס לתשלום.',
    /** Opens the editor afresh; it doesn't replace this cart box (a later step). */
    rebuild: 'בנייה מחדש בעורך',
    rebuildLabel: (title: string) => `בנייה מחדש בעורך: ${title}`,
    remove: 'הסרה',
    removeLabel: (title: string) => `הסרת ${title} מהסל`,
  },
  item: {
    name: (productName: string, sizeLabel: string) =>
      `${productName} ${sizeLabel}`,
    unitPrice: (agorot: number) => `${formatPrice(agorot)} ליחידה`,
    remove: 'הסרה',
    removeLabel: (name: string) => `הסרת ${name} מהסל`,
    hiddenName: 'מוצר שדורש אישור גיל',
    hiddenRemoveLabel: 'הסרת המוצר שדורש אישור גיל מהסל',
  },
  totals: {
    title: 'סיכום הסל',
    regular: 'מחיר רגיל',
    discount: 'הנחות בוקסים',
    final: 'סה״כ',
    issuesLeftOut: 'פריטים עם הודעה לא נכללים בסכום.',
    checkout: 'לתשלום',
    /** The cart-wide `box.checkoutWaits`: a loose line can hold checkout back too. */
    checkoutWaits: 'עד שהפריטים עם ההודעה יסודרו, אי אפשר לעבור לתשלום.',
    vat: 'המחירים כוללים מע״מ',
  },
  issue,
  issueFix: (cartIssue: CartIssue) => ISSUE_FIXES[cartIssue.code],
  /** A box's issue, with the product it is about when the viewer may see it. */
  boxIssue: (boxIssue: CartBoxIssue, productName?: string) => {
    if (boxIssue.variantId === null) return 'הבוקס הזה כבר לא זמין באתר';
    return productName ? `${productName}: ${issue(boxIssue)}` : issue(boxIssue);
  },
  errors: {
    onlyLeft,
    noneLeft: 'אין עוד מהמוצר הזה במלאי',
    tooManyBoxes: `אפשר להחזיק עד ${MAX_CART_BOXES} בוקסים בסל`,
    notAvailable: 'המוצר לא זמין כרגע להוספה',
    failed: 'לא הצלחנו להוסיף לסל. נסו שוב.',
    updateFailed: 'לא הצלחנו לעדכן את הסל. נסו שוב.',
  },
} as const;
