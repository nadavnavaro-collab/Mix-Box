/** Every word on the Home page. */
export const HOME_COPY = {
  hero: {
    label: 'MIXBOX — הערב שלכם, הכל בבוקס אחד',
    tagline: 'Mix Your Night.',
    titleTop: 'הערב שלכם.',
    titleBottom: 'הכל בבוקס אחד.',
    text: 'מתכננים ערב עם חברים או דייט? ספרו לנו מה האירוע וכמה אתם, ואנחנו נרכיב לכם את כל מה שצריך.',
    buildCta: 'בנו לי בוקס',
    readyCta: 'לבוקסים המוכנים',
    pauseVideo: 'עצירת הסרטון',
    playVideo: 'הפעלת הסרטון',
  },
  benefits: {
    label: 'היתרונות',
    vibe: { title: 'בוחרים וייב', text: 'בוחרים את סוג הערב.' },
    fullBox: { title: 'מקבלים בוקס מלא', text: 'אנחנו ממליצים על כל מה שצריך.' },
    personal: { title: 'מתאימים אישית', text: 'מחליפים מוצרים ומשנים כמויות.' },
    delivery: { title: 'משלוח או איסוף', text: 'בוחרים מה שנוח לכם.' },
  },
  boxes: {
    title: 'הבוקסים האהובים',
    subtitle: 'ערבים מוכנים לכל אירוע.',
    all: 'לכל הבוקסים',
    loading: 'טוענים את הבוקסים…',
    emptyTitle: 'הבוקסים בדרך',
    emptyText: 'בינתיים אפשר לבנות בוקס משלכם.',
    view: 'לצפייה ולהתאמה',
    viewBox: (name: string) => `לצפייה ולהתאמה: ${name}`,
    people: (fixedParticipants: number | null) => {
      if (fixedParticipants === null) return 'מחושב לפי מספר המשתתפים';
      if (fixedParticipants === 2) return 'לזוג · 2 משתתפים';
      return `${fixedParticipants} משתתפים`;
    },
  },
  categories: {
    title: 'קטגוריות פופולריות',
    drinks: 'שתייה ומיקסרים',
    snacks: 'נשנושים',
    games: 'משחקי מסיבה',
    essentials: 'אביזרים ומתכלים',
  },
  how: {
    title: 'איך זה עובד',
    tell: {
      title: 'ספרו לנו על הערב',
      text: 'שתי דרכים, בחרו מה שנוח:',
    },
    pick: {
      title: 'בחירה מהירה',
      text: 'סוג הערב וכמה אתם.',
    },
    words: {
      title: 'ספרו לנו במילים',
      text: 'מתארים את הערב, וה־AI בוחר בוקס.',
    },
    get: {
      title: 'קבלו בוקס מותאם אישית',
      text: 'שתייה, נשנושים, משחק ואביזרים — בכמויות שמתאימות לקבוצה.',
    },
    order: {
      title: 'התאימו והזמינו',
      text: 'מחליפים, מוסיפים, ומזמינים במשלוח או באיסוף עצמי.',
    },
  },
  info: {
    discount: {
      eyebrow: 'הנחת בוקס',
      title: 'בוקס מלא חוסך לכם עד 15%',
      text: 'בוקס עם שתייה, נשנושים, משחק ואביזרים מקבל הנחה — וככל שהוא גדול יותר, ההנחה גדלה: 10%, 12% או 15%.',
    },
    delivery: {
      eyebrow: 'משלוח',
      title: 'משלוח חינם בהזמנה מעל 400 ₪',
      text: 'או איסוף עצמי בחינם מאלנבי 105, תל אביב.',
    },
  },
  story: {
    title: 'הסיפור שלנו',
    text: 'פחות תכנון, פחות תיאומים, יותר כיף. MIXBOX נולד כדי שערב עם חברים יתחיל בלחיצה אחת.',
    punchline: 'אתם מביאים את האנשים. אנחנו מביאים את הערב.',
  },
} as const;
