/** How each price row reads: the total stands out, a discount is green. */
export const PRICE_ROW_TONE = {
  regular: { label: 'text-body', value: 'text-lead font-bold' },
  discount: { label: 'text-body', value: 'text-lead font-bold text-success' },
  final: { label: 'text-lead font-bold', value: 'text-heading font-extrabold' },
} as const;

export type PriceRowTone = keyof typeof PRICE_ROW_TONE;
