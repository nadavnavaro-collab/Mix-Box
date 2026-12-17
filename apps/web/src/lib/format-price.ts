const ils = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
});

/** The one price formatter: agorot → "12.90 ₪" (he-IL). */
export function formatPrice(agorot: number): string {
  return ils.format(agorot / 100);
}
