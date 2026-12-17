import { normalizeSearch } from '@mixbox/contracts';

// The rule lives in @mixbox/contracts (no test target there); both apps use it
describe('normalizeSearch', () => {
  it('trims the text', () => {
    expect(normalizeSearch('  קוקה קולה ')).toBe('קוקה קולה');
  });

  it.each([undefined, null, '', '   '])('reads %p as no search', (text) => {
    expect(normalizeSearch(text)).toBeUndefined();
  });
});
