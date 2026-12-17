import type { BoxHighlights } from '../../lib/box-highlights';

/** "10.5", "7": one decimal at most, as the explanation reads it. */
const amount = (value: number) => String(value);

/** "א, ב ו־ג": the Hebrew list with ו־ before the last. */
const list = (parts: string[]) =>
  parts.length <= 1
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} ו־${parts[parts.length - 1]}`;

export const QUESTIONNAIRE_COPY = {
  page: {
    title: 'בנו בוקס לערב שלכם',
    subtitle:
      'יש שתי דרכים להתחיל. בשתיהן מקבלים את אותו בוקס מפורט, שאפשר לערוך.',
  },
  tabs: {
    label: 'איך לבנות את הבוקס',
    pick: { title: 'בחירה מהירה', text: 'בוחרים סוג ערב ומספר משתתפים' },
    ai: { title: 'ספרו לנו במילים', text: 'כותבים מה מתכננים, ואנחנו בוחרים' },
  },
  event: {
    step: 'שלב 1 מתוך 2',
    title: 'מה האירוע?',
    text: 'בחרו וייב. אנחנו נדאג לשאר.',
    loading: 'טוענים סוגי ערב…',
  },
  carousel: {
    label: 'בוקסים לפי סוג ערב',
    roleDescription: 'קרוסלה',
    slideRole: 'שקף',
    position: (index: number, count: number) => `${index} מתוך ${count}`,
    contents: (participants: number) => `מה בבוקס · ל־${participants} משתתפים`,
    packing: 'אורזים את הבוקס…',
    unavailable: 'לא הצלחנו לטעון את התכולה כרגע.',
    chip: (name: string, packages: number) =>
      packages > 1 ? `${name} ×${packages}` : name,
    previous: 'הבוקס הקודם',
    next: 'הבוקס הבא',
    goTo: (title: string) => `מעבר ל${title}`,
    legend: 'צבע לכל קבוצה',
  },
  participants: {
    step: 'שלב 2 מתוך 2',
    title: 'כמה אנשים מגיעים?',
  },
  build: {
    button: 'בנו לי בוקס',
  },
  result: {
    loading: 'מחפשים את הבוקס המתאים…',
    title: 'הבוקס שמתאים לכם',
    alternative: (title: string) => `או אולי דווקא ${title}?`,
    toAlternative: 'לבוקס הזה',
  },
  /**
   * The explanation from the packed box: the box and the count, then its
   * games and the totals it holds, only those it has, e.g. "ערב ביר פונג ל־14
   * משתתפים: ערכת ביר פונג, 27 ל׳ שתייה, 1.6 ק״ג נשנושים ו־7 ק״ג קרח."
   */
  recommendationSentence: (
    title: string,
    participants: number,
    { games, drinksLitres, snacksKg, iceKg }: BoxHighlights,
  ) => {
    const parts = [
      ...games,
      ...(drinksLitres > 0 ? [`${amount(drinksLitres)} ל׳ שתייה`] : []),
      ...(snacksKg > 0 ? [`${amount(snacksKg)} ק״ג נשנושים`] : []),
      ...(iceKg > 0 ? [`${amount(iceKg)} ק״ג קרח`] : []),
    ];
    const head = `${title} ל־${participants} משתתפים`;
    return parts.length > 0 ? `${head}: ${list(parts)}.` : `${head}.`;
  },
} as const;
