import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

/**
 * The spec's "Validation rules" table, as the global ValidationPipe applies
 * it (transform, whitelist, forbid unknown). Covers auth-age-gate AC1, T4.
 */
async function check<T extends object>(type: new () => T, body: object) {
  const dto = plainToInstance(type, body);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  const fields = errors.flatMap((e) =>
    e.children?.length
      ? e.children.map((c) => `${e.property}.${c.property}`)
      : [e.property],
  );
  return { dto, fields };
}

const valid = {
  firstName: 'דנה',
  lastName: 'לוי',
  email: 'dana@example.com',
  password: 'correct horse',
  confirmPassword: 'correct horse',
};

describe('RegisterDto', () => {
  it('accepts the required fields alone (S8: no address)', async () => {
    const { dto, fields } = await check(RegisterDto, valid);
    expect(fields).toEqual([]);
    expect(dto.phone).toBeUndefined();
    expect(dto.address).toBeUndefined();
  });

  it('trims the text fields and stores the email lowercase', async () => {
    const { dto, fields } = await check(RegisterDto, {
      ...valid,
      firstName: '  דנה ',
      lastName: ' לוי ',
      email: '  Dana.Levi@Example.COM ',
    });
    expect(fields).toEqual([]);
    expect(dto).toMatchObject({
      firstName: 'דנה',
      lastName: 'לוי',
      email: 'dana.levi@example.com',
    });
  });

  it('never trims or changes the password', async () => {
    const { dto } = await check(RegisterDto, {
      ...valid,
      password: ' spaced pass ',
      confirmPassword: ' spaced pass ',
    });
    expect(dto.password).toBe(' spaced pass ');
  });

  it.each(['firstName', 'lastName', 'email', 'password', 'confirmPassword'])(
    'requires %s',
    async (field) => {
      const body: Record<string, unknown> = { ...valid };
      delete body[field];
      expect((await check(RegisterDto, body)).fields).toContain(field);
    },
  );

  it.each<[string, object, string]>([
    ['an empty first name', { firstName: '   ' }, 'firstName'],
    ['a 51-character last name', { lastName: 'א'.repeat(51) }, 'lastName'],
    ['an invalid email', { email: 'dana@' }, 'email'],
    [
      'an email over 254 characters',
      { email: `${'a'.repeat(64)}@${'b'.repeat(186)}.com` },
      'email',
    ],
    [
      'a 7-character password',
      { password: '1234567', confirmPassword: '1234567' },
      'password',
    ],
    [
      'a 73-character password',
      { password: 'p'.repeat(73), confirmPassword: 'p'.repeat(73) },
      'password',
    ],
    [
      'a confirm password that differs',
      { confirmPassword: 'correct horsE' },
      'confirmPassword',
    ],
    [
      'a terms field, which sign-up does not have',
      { acceptTerms: true },
      'acceptTerms',
    ],
    ['an age field, which sign-up does not ask', { isAdult: true }, 'isAdult'],
    ['a role, which only our server sets', { role: 'ADMIN' }, 'role'],
    ['a number for a name', { firstName: 42 }, 'firstName'],
  ])('refuses %s', async (_, change, field) => {
    expect(
      (await check(RegisterDto, { ...valid, ...change })).fields,
    ).toContain(field);
  });

  it('accepts 1–50 character names and 8 and 72 character passwords', async () => {
    for (const change of [
      { firstName: 'א', lastName: 'ב'.repeat(50) },
      { password: 'p'.repeat(8), confirmPassword: 'p'.repeat(8) },
      { password: 'p'.repeat(72), confirmPassword: 'p'.repeat(72) },
    ]) {
      expect(
        (await check(RegisterDto, { ...valid, ...change })).fields,
      ).toEqual([]);
    }
  });

  describe('phone (Israeli, optional, stored as digits)', () => {
    it.each([
      ['052-1234567', '0521234567'],
      ['0521234567', '0521234567'],
      ['03-1234567', '031234567'],
      ['091234567', '091234567'],
      [' 054-7654321 ', '0547654321'],
    ])('accepts %p as %p', async (phone, digits) => {
      const { dto, fields } = await check(RegisterDto, { ...valid, phone });
      expect(fields).toEqual([]);
      expect(dto.phone).toBe(digits);
    });

    it.each([
      '1234567890',
      '052-123456',
      '052-12345678',
      '05-21234567',
      '+972521234567',
      '052 1234567',
      '052--1234567',
      '011234567',
      'abc',
    ])('refuses %p', async (phone) => {
      expect((await check(RegisterDto, { ...valid, phone })).fields).toEqual([
        'phone',
      ]);
    });

    it('treats an empty phone as none', async () => {
      const { dto, fields } = await check(RegisterDto, {
        ...valid,
        phone: '  ',
      });
      expect(fields).toEqual([]);
      expect(dto.phone).toBeUndefined();
    });
  });

  describe('address (all three or none)', () => {
    const address = { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' };

    it('accepts all three, trimmed', async () => {
      const { dto, fields } = await check(RegisterDto, {
        ...valid,
        address: { city: ' חיפה ', street: 'הנביאים ', buildingNumber: ' 12א' },
      });
      expect(fields).toEqual([]);
      expect(dto.address).toEqual(address);
    });

    it.each<[string, object]>([
      ['only the city', { city: 'חיפה' }],
      ['no building number', { city: 'חיפה', street: 'הנביאים' }],
      ['an empty street', { ...address, street: '  ' }],
    ])('refuses %s', async (_, partial) => {
      expect(
        (await check(RegisterDto, { ...valid, address: partial })).fields,
      ).toContain('address');
    });

    it('treats an address of empty fields as none', async () => {
      const { dto, fields } = await check(RegisterDto, {
        ...valid,
        address: { city: '', street: ' ', buildingNumber: '' },
      });
      expect(fields).toEqual([]);
      expect(dto.address).toBeUndefined();
    });

    it.each<[string, object, string]>([
      [
        'an 81-character city',
        { ...address, city: 'א'.repeat(81) },
        'address.city',
      ],
      [
        'an 81-character street',
        { ...address, street: 'א'.repeat(81) },
        'address.street',
      ],
      [
        'an 11-character building number',
        { ...address, buildingNumber: '1'.repeat(11) },
        'address.buildingNumber',
      ],
      ['an unknown address field', { ...address, floor: '3' }, 'address.floor'],
    ])('refuses %s', async (_, value, field) => {
      expect(
        (await check(RegisterDto, { ...valid, address: value })).fields,
      ).toContain(field);
    });

    it('refuses an address that is not an object', async () => {
      expect(
        (await check(RegisterDto, { ...valid, address: 'חיפה' })).fields,
      ).toContain('address');
    });
  });
});

describe('LoginDto', () => {
  it('accepts an email and a password, the email trimmed and lowercase', async () => {
    const { dto, fields } = await check(LoginDto, {
      email: ' Dana@Example.com ',
      password: 'whatever',
    });
    expect(fields).toEqual([]);
    expect(dto.email).toBe('dana@example.com');
  });

  it.each<[object, string]>([
    [{ password: 'x' }, 'email'],
    [{ email: 'dana@example.com' }, 'password'],
    [{ email: 'dana@example.com', password: '' }, 'password'],
    [{ email: 'not-an-email', password: 'x' }, 'email'],
    [{ email: 'dana@example.com', password: 'p'.repeat(73) }, 'password'],
  ])('refuses %p', async (body, field) => {
    expect((await check(LoginDto, body)).fields).toContain(field);
  });
});
