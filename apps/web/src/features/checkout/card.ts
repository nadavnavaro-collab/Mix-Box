/**
 * The simulated card form. Checked here for format only, kept in the payment
 * step's own state, and never sent or stored: the order request has no card
 * field at all.
 */
export type CardValues = { number: string; expiry: string; cvv: string };

export type CardErrorKind =
  'required' | 'cardNumber' | 'expiry' | 'expired' | 'cvv';

export type CardErrors = Partial<Record<keyof CardValues, CardErrorKind>>;

/** In the order the form shows them: the first one with an error gets focus. */
export const CARD_FIELDS = ['number', 'expiry', 'cvv'] as const;

export const emptyCard: CardValues = { number: '', expiry: '', cvv: '' };

/** 13 to 19 digits, in groups split by spaces or dashes. */
const CARD_NUMBER = /^\d{13,19}$/;
const EXPIRY = /^(0[1-9]|1[0-2])\/(\d{2})$/;
const CVV = /^\d{3,4}$/;

function cardNumber(value: string): CardErrorKind | undefined {
  const digits = value.replace(/[\s-]/g, '');
  if (digits === '') return 'required';
  return CARD_NUMBER.test(digits) ? undefined : 'cardNumber';
}

/** A card is good through the last day of its month. */
function expiry(value: string, today: Date): CardErrorKind | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return 'required';
  const match = EXPIRY.exec(trimmed);
  if (!match) return 'expiry';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const thisMonth = today.getFullYear() * 12 + today.getMonth() + 1;
  return year * 12 + month < thisMonth ? 'expired' : undefined;
}

function cvv(value: string): CardErrorKind | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return 'required';
  return CVV.test(trimmed) ? undefined : 'cvv';
}

export function validateCard(values: CardValues, today: Date): CardErrors {
  const errors: CardErrors = {
    number: cardNumber(values.number),
    expiry: expiry(values.expiry, today),
    cvv: cvv(values.cvv),
  };
  return Object.fromEntries(
    Object.entries(errors).filter(([, kind]) => kind !== undefined),
  );
}
