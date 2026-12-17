import type { LoginTab } from '../../lib/routes';
import type { AuthFailure } from './auth-failure';
import type { AuthField, FieldErrorKind } from './validation';

/** An empty field says what to write in it, not just "required". */
const REQUIRED = {
  email: 'כתבו את האימייל שלכם',
  password: 'כתבו סיסמה',
  firstName: 'כתבו שם פרטי',
  lastName: 'כתבו שם משפחה',
  confirmPassword: 'כתבו שוב את הסיסמה',
  phone: 'כתבו מספר טלפון',
  city: 'כתבו את העיר',
  street: 'כתבו את שם הרחוב',
  buildingNumber: 'כתבו מספר בניין',
} satisfies Record<AuthField, string>;

/** A value that is there but refused: what is wrong, and how to fix it. */
const FIELD_ERRORS = {
  tooLong: 'הטקסט ארוך מדי, קצרו אותו',
  email: 'כתובת אימייל לא תקינה',
  passwordTooShort: 'הסיסמה קצרה מדי, כתבו לפחות 8 תווים',
  passwordTooLong: 'הסיסמה ארוכה מדי, עד 72 תווים',
  mismatch: 'הסיסמאות לא תואמות',
  phone: 'מספר טלפון לא תקין, למשל 050-1234567',
  addressIncomplete: 'כתובת נשמרת רק עם עיר, רחוב ומספר בניין',
} satisfies Record<Exclude<FieldErrorKind, 'required'>, string>;

export const AUTH_COPY = {
  /** The panel beside the form. Only what is true today: no cart is kept yet. */
  welcome: {
    title: 'הערב שלכם מחכה.',
    text: 'חשבון צריך רק כדי להזמין.',
  },
  tabsLabel: 'התחברות או הרשמה',
  tabs: {
    login: 'התחברות',
    register: 'הרשמה',
  } satisfies Record<LoginTab, string>,
  /** Required fields get their star from the field, so the names stay clean. */
  fields: {
    email: 'אימייל',
    password: 'סיסמה',
    firstName: 'שם פרטי',
    lastName: 'שם משפחה',
    confirmPassword: 'אימות סיסמה',
    phone: 'טלפון (לא חובה)',
    city: 'עיר',
    street: 'רחוב',
    buildingNumber: 'מספר בניין',
  },
  phonePlaceholder: '050-1234567',
  address: {
    open: 'הוספת כתובת למשלוח (לא חובה)',
    close: 'הסתרת הכתובת',
    hint: 'אם תמלאו עיר, רחוב ומספר בניין — הכתובת תישמר ככתובת ברירת המחדל.',
  },
  submit: {
    login: 'התחברות',
    register: 'יצירת חשבון',
    pending: 'רגע…',
  },
  /** Why a field's value was refused, in words that say what to do. */
  fieldError: (field: AuthField, kind: FieldErrorKind) =>
    kind === 'required' ? REQUIRED[field] : FIELD_ERRORS[kind],
  /** What went wrong (the Alert's title) and what to do (its text). */
  failures: {
    'invalid-credentials': {
      title: 'האימייל או הסיסמה שגויים',
      text: 'בדקו אותם ונסו שוב.',
    },
    // followed by the `emailTakenLink` link, on the register tab
    'email-taken': {
      title: 'האימייל כבר רשום',
      text: 'אפשר להתחבר איתו במקום להירשם.',
    },
    'too-many': { title: 'יותר מדי ניסיונות', text: 'נסו שוב בעוד דקה.' },
    unavailable: {
      title: 'ההתחברות לא זמינה כרגע',
      text: 'נסו שוב בעוד כמה דקות.',
    },
    invalid: { title: 'חלק מהפרטים לא תקינים', text: 'בדקו אותם ונסו שוב.' },
    unexpected: { title: 'משהו השתבש', text: 'נסו שוב.' },
  } satisfies Record<AuthFailure, { title: string; text: string }>,
  emailTakenLink: 'להתחבר',
  header: {
    login: 'התחברות',
    greeting: (firstName: string) => `שלום, ${firstName}`,
    orders: 'ההזמנות שלי',
    logout: 'התנתקות',
    logoutAll: 'התנתקות מכל המכשירים',
    logoutFailed: 'ההתנתקות לא הצליחה. נסו שוב.',
  },
} as const;
