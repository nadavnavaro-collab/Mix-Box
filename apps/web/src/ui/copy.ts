export const UI_COPY = {
  /** The form error summary's title. */
  fieldsToFix: (count: number) =>
    count === 1 ? 'יש שדה אחד לתקן' : `יש ${count} שדות לתקן`,
  loading: 'טוענים…',
  error: {
    title: 'משהו השתבש',
    text: 'לא הצלחנו לטעון את המידע. נסו שוב בעוד רגע.',
    retry: 'לנסות שוב',
  },
  notFound: {
    title: 'לא מצאנו את הדף הזה',
    text: 'ייתכן שהקישור שגוי או שהמוצר כבר לא זמין.',
    back: 'חזרה לחנות',
  },
} as const;
