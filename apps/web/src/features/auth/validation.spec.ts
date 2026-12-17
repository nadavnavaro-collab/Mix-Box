import { describe, expect, it } from 'vitest';
import {
  emptyRegisterValues,
  type RegisterValues,
  toRegisterRequest,
  validateLogin,
  validateRegister,
} from './validation';

// covers auth-age-gate AC1, AC9, T9: the spec's "Validation rules" table, client side

const valid: RegisterValues = {
  ...emptyRegisterValues,
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'dana@example.com',
  password: 'correct horse',
  confirmPassword: 'correct horse',
};

describe('validateLogin', () => {
  it('accepts an email and a password', () => {
    expect(
      validateLogin({ email: ' Dana@Example.com ', password: 'x' }),
    ).toEqual({});
  });

  it('requires both', () => {
    expect(validateLogin({ email: '  ', password: '' })).toEqual({
      email: 'required',
      password: 'required',
    });
  });

  it('refuses an invalid email and a password over 72', () => {
    expect(validateLogin({ email: 'dana@', password: 'p'.repeat(73) })).toEqual(
      { email: 'email', password: 'passwordTooLong' },
    );
  });
});

describe('validateRegister', () => {
  it('accepts the required fields alone (S8: no phone, no address)', () => {
    expect(validateRegister(valid)).toEqual({});
  });

  it('requires the names, email and both passwords', () => {
    expect(validateRegister(emptyRegisterValues)).toEqual({
      firstName: 'required',
      lastName: 'required',
      email: 'required',
      password: 'required',
      confirmPassword: 'required',
    });
  });

  it.each<
    [Partial<RegisterValues>, Partial<Record<keyof RegisterValues, string>>]
  >([
    [{ firstName: '   ' }, { firstName: 'required' }],
    [{ lastName: 'א'.repeat(51) }, { lastName: 'tooLong' }],
    [{ email: 'not-an-email' }, { email: 'email' }],
    [{ email: `${'a'.repeat(250)}@b.co` }, { email: 'tooLong' }],
    [
      { password: '1234567', confirmPassword: '1234567' },
      { password: 'passwordTooShort' },
    ],
    [
      { password: 'p'.repeat(73), confirmPassword: 'p'.repeat(73) },
      { password: 'passwordTooLong' },
    ],
    [{ confirmPassword: 'correct horsE' }, { confirmPassword: 'mismatch' }],
    [{ phone: '052-123456' }, { phone: 'phone' }],
    [{ phone: '+972521234567' }, { phone: 'phone' }],
  ])('refuses %p', (change, errors) => {
    expect(validateRegister({ ...valid, ...change })).toEqual(errors);
  });

  it('accepts 1 and 50 character names, 8 and 72 character passwords', () => {
    for (const change of [
      { firstName: 'א', lastName: 'ב'.repeat(50) },
      { password: 'p'.repeat(8), confirmPassword: 'p'.repeat(8) },
      { password: 'p'.repeat(72), confirmPassword: 'p'.repeat(72) },
    ]) {
      expect(validateRegister({ ...valid, ...change })).toEqual({});
    }
  });

  it.each(['052-1234567', '0521234567', '03-1234567', '091234567'])(
    'accepts the phone %p',
    (phone) => {
      expect(validateRegister({ ...valid, phone })).toEqual({});
    },
  );

  describe('address: all three or none', () => {
    const address = { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' };

    it('accepts all three', () => {
      expect(validateRegister({ ...valid, ...address })).toEqual({});
    });

    it('marks the missing parts when only some are given', () => {
      expect(validateRegister({ ...valid, city: 'חיפה', street: ' ' })).toEqual(
        { street: 'addressIncomplete', buildingNumber: 'addressIncomplete' },
      );
    });

    it('checks each part’s length', () => {
      expect(
        validateRegister({
          ...valid,
          ...address,
          city: 'א'.repeat(81),
          street: 'א'.repeat(81),
          buildingNumber: '1'.repeat(11),
        }),
      ).toEqual({
        city: 'tooLong',
        street: 'tooLong',
        buildingNumber: 'tooLong',
      });
    });
  });
});

describe('toRegisterRequest', () => {
  it('trims the text, never the password, and leaves out the empty optionals', () => {
    expect(
      toRegisterRequest({
        ...valid,
        firstName: ' דנה ',
        email: ' dana@example.com ',
        password: ' pass word ',
        confirmPassword: ' pass word ',
        phone: '  ',
        city: ' ',
      }),
    ).toEqual({
      firstName: 'דנה',
      lastName: 'לוי',
      email: 'dana@example.com',
      password: ' pass word ',
      confirmPassword: ' pass word ',
    });
  });

  it('sends the phone and the whole address when given', () => {
    expect(
      toRegisterRequest({
        ...valid,
        phone: ' 052-1234567 ',
        city: ' חיפה',
        street: 'הנביאים ',
        buildingNumber: '12א',
      }),
    ).toMatchObject({
      phone: '052-1234567',
      address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' },
    });
  });
});
