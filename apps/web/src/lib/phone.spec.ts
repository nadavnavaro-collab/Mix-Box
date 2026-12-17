import { describe, expect, it } from 'vitest';
import { formatPhone, isPhone } from './phone';

// covers checkout-order-history AC4, T7: registration and checkout share the API's phone rule

describe('isPhone', () => {
  it.each([
    '050-1234567',
    '0501234567',
    '03-1234567',
    '091234567',
    ' 0521234567 ',
  ])('accepts %s', (phone) => expect(isPhone(phone)).toBe(true));

  it.each(['', '12345', '0601234567', '050-123456', '+972501234567'])(
    'refuses %s',
    (phone) => expect(isPhone(phone)).toBe(false),
  );
});

describe('formatPhone', () => {
  it.each([
    ['0501234567', '050-1234567'],
    ['031234567', '03-1234567'],
    ['050-1234567', '050-1234567'],
  ])('shows %s as %s', (stored, shown) =>
    expect(formatPhone(stored)).toBe(shown),
  );

  it('leaves anything else as it is', () =>
    expect(formatPhone('12345')).toBe('12345'));
});
