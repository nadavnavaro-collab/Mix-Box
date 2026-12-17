import { REMOVED, stripPersonalDetails } from './personal-details';

describe('stripPersonalDetails', () => {
  it('removes phones, e-mails and ID numbers before the text is sent (S27)', () => {
    expect(
      stripPersonalDetails(
        'ערב חברים ל־6, הטלפון שלי 054-1234567, dana@example.com, ת״ז 123456789',
      ),
    ).toBe(`ערב חברים ל־6, הטלפון שלי ${REMOVED}, ${REMOVED}, ת״ז ${REMOVED}`);
  });

  it.each([
    '0541234567',
    '054 123 4567',
    '+972-54-123-4567',
    '+972541234567',
    '972501234567',
    '050 123 45 67',
    '+972 (0)50-123-4567',
    '03-1234567',
  ])('removes the phone %s', (phone) => {
    expect(stripPersonalDetails(`תתקשרו ${phone} תודה`)).toBe(
      `תתקשרו ${REMOVED} תודה`,
    );
  });

  it('keeps counts, ages and years', () => {
    const text = 'יום הולדת 30 ל־20 מוזמנים, 8 חברים, 2026';
    expect(stripPersonalDetails(text)).toBe(text);
  });
});
