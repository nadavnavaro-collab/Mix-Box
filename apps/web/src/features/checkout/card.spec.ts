import { describe, expect, it } from 'vitest';
import { validateCard } from './card';

// covers checkout-order-history AC10, T7: the simulated card is checked for format only

const today = new Date(2026, 11, 7);
const valid = { number: '4242 4242 4242 4242', expiry: '12/28', cvv: '123' };

describe('validateCard', () => {
  it('accepts a well-formed card', () => {
    expect(validateCard(valid, today)).toEqual({});
  });

  it('asks for every field', () => {
    expect(validateCard({ number: '', expiry: '', cvv: '' }, today)).toEqual({
      number: 'required',
      expiry: 'required',
      cvv: 'required',
    });
  });

  it.each(['4242', '4242 4242 4242 4242 4242', '4242-abcd-4242-4242'])(
    'refuses the number %s',
    (number) => {
      expect(validateCard({ ...valid, number }, today)).toEqual({
        number: 'cardNumber',
      });
    },
  );

  it.each(['13/28', '1228', '12/2028', '00/28'])(
    'refuses the expiry %s',
    (expiry) => {
      expect(validateCard({ ...valid, expiry }, today)).toEqual({
        expiry: 'expiry',
      });
    },
  );

  it('refuses a card that expired last month, and takes one valid this month', () => {
    expect(validateCard({ ...valid, expiry: '11/26' }, today)).toEqual({
      expiry: 'expired',
    });
    expect(validateCard({ ...valid, expiry: '12/26' }, today)).toEqual({});
  });

  it.each(['12', '12345', '1a3'])('refuses the CVV %s', (cvv) => {
    expect(validateCard({ ...valid, cvv }, today)).toEqual({ cvv: 'cvv' });
  });
});
