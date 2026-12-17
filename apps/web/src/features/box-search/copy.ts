import { MAX_SEARCH_TEXT } from '@mixbox/contracts';

const PARTICIPANTS_TITLE = 'כמה אנשים מגיעים?';

/** Every string of the "ספרו לנו במילים" tab. */
export const BOX_SEARCH_COPY = {
  title: 'ספרו לנו על הערב',
  intro:
    'כתבו מה אתם מתכננים ולכמה אנשים, ונבחר בשבילכם את הבוקס ואת מספר המשתתפים.',
  label: 'איזה ערב אתם מתכננים?',
  placeholder:
    'למשל: אנחנו 8 חברים מהעבודה, ערב גיבוש עם משחקים מצחיקים ומשהו שיעזור לנו להכיר',
  counter: (length: number) =>
    `${length} / ${MAX_SEARCH_TEXT} · אל תכתבו פרטים אישיים`,
  submit: 'מצאו לי חבילה',
  examplesLabel: 'דוגמאות:',
  examples: [
    'אנחנו 8 חברים מהעבודה, ערב גיבוש עם משחקים מצחיקים ומשהו שיעזור לנו להכיר',
    'אנחנו 6 חברים, רוצים ערב רגוע עם חטיפים ומשחקי חברה',
    '12 חברים, מסיבת בית לפני יציאה עם בירות ותחרות ביר פונג',
    'ערב רומנטי לזוג עם יין ומשחק שיחה',
  ],
  /** What the search does while it runs, shown one after another. */
  steps: ['קוראים את מה שכתבתם', 'בוחרים מתוך הערבים שלנו', 'מחשבים כמויות'],
  unclear: {
    title: 'איזה ערב אתם מתכננים?',
    text: 'משחקים, מסיבה, ערב רגוע או ערב זוגי? כמה מילים על האווירה יעזרו.',
  },
  offTopic: {
    title: 'אנחנו עוזרים רק בבחירת בוקס לערב',
    text: 'ספרו לנו איזה ערב אתם מתכננים, ונמצא לכם בוקס מתאים.',
  },
  busy: {
    title: 'הרבה חיפושים בזמן קצר',
    text: 'נסו שוב בעוד דקה, או בחרו בבחירה המהירה.',
  },
  unavailable: {
    title: 'החיפוש לא זמין כרגע',
    text: 'אפשר לבחור בבחירה המהירה, זה לוקח רגע.',
  },
  toQuickPick: 'לבחירה המהירה',
  picksTitle: (count: number, participants: number) =>
    count === 1
      ? `הבוקס שהכי מתאים ל־${participants} משתתפים · הפירוט למטה`
      : `${count} הבוקסים שהכי מתאימים ל־${participants} משתתפים · הפירוט למטה`,
  guessed: (participants: number) =>
    `לא כתבתם כמה אתם, אז בחרנו ל־${participants}. אפשר לשנות ב״${PARTICIPANTS_TITLE}״.`,
  /** The count step under the picks; the shown box is packed for it. */
  participantsTitle: PARTICIPANTS_TITLE,
  pickFor: (participants: number) => `ל־${participants} משתתפים`,
  /** On the first pick when there are several. */
  bestMatch: 'ההתאמה הטובה ביותר',
  pickLabel: (rank: number, title: string, participants: number) =>
    `${rank}. ${title}, ל־${participants} משתתפים`,
} as const;
