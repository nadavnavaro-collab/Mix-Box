/** How each row of the summary reads: the final price stands out, the discount is green. */
export const ROW_TONE = {
  regular: { label: 'text-body', value: 'text-lead font-bold' },
  discount: { label: 'text-body', value: 'text-lead font-bold text-success' },
  final: { label: 'text-lead font-bold', value: 'text-heading font-extrabold' },
} as const;

export type RowTone = keyof typeof ROW_TONE;
