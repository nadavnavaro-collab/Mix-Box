import { formatPrice } from '../../lib/format-price';
import { PRICE_ROW_TONE, type PriceRowTone } from './constants';

export type PriceRowProps = {
  label: string;
  /** In agorot. */
  amount: number;
  tone?: PriceRowTone;
  /** Shown instead of 0 (a free delivery reads "חינם", not "0.00 ₪"). */
  freeText?: string;
};

/** One labelled amount of a box, the cart or an order; a discount reads as a minus. */
export function PriceRow({
  label,
  amount,
  tone = 'regular',
  freeText,
}: PriceRowProps) {
  const price = formatPrice(amount);
  const signed = tone === 'discount' ? `−${price}` : price;
  const value = amount === 0 && freeText ? freeText : signed;
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={PRICE_ROW_TONE[tone].label}>{label}</span>
      <span className={PRICE_ROW_TONE[tone].value}>{value}</span>
    </div>
  );
}
