export const AGE_COPY = {
  question: {
    title: 'האם אתם בני 18 ומעלה?',
    text: 'בחנות יש גם משקאות אלכוהוליים, ומכירתם מותרת רק מגיל 18.',
    adult: 'כן, אני בן/בת 18 ומעלה',
    minor: 'לא',
  },
  saving: 'רגע…',
  saveFailed: 'לא הצלחנו לשמור. נסו שוב.',
  change: 'שינוי הצהרת גיל',
  /** Why a visitor who answered "no" doesn't see alcohol, by where it is shown. */
  notice: {
    shop: 'משקאות אלכוהוליים מוסתרים, כי ציינתם שאתם מתחת לגיל 18.',
    boxes:
      'הבוקסים מוצגים בלי אלכוהול: החלפנו בירה, יין ומשקאות חריפים בחלופות בלי אלכוהול, כי ציינתם שאתם מתחת לגיל 18.',
    'not-found':
      'מחפשים משקה אלכוהולי? הוא מוצג רק אם ציינתם שאתם בני 18 ומעלה.',
  },
} as const;

export type AgeNoticeVariant = keyof typeof AGE_COPY.notice;
