import { maskEmail } from './mask-email';

// covers auth-age-gate AC8, T7: a logged email is masked
describe('maskEmail', () => {
  it.each([
    ['dana.levi@example.com', 'd***@example.com'],
    ['a@b.co', 'a***@b.co'],
    ['Dana@Example.com', 'd***@example.com'],
  ])('%s → %s', (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });

  it.each(['', 'no-at-sign', '@example.com', 'dana@'])(
    'hides %p entirely when it is not an email',
    (value) => {
      expect(maskEmail(value)).toBe('***');
    },
  );
});
