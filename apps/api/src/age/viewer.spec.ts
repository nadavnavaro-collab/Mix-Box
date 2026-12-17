import { isAdult, viewerFrom } from './viewer';

describe('viewerFrom', () => {
  it.each([
    ['1', 'adult'],
    ['0', 'minor'],
    ['yes', 'unknown'],
    ['toString', 'unknown'],
    [undefined, 'unknown'],
  ])('reads the cookie value %s as %s', (value, age) => {
    const cookies = value === undefined ? {} : { mixbox_age: value };
    expect(viewerFrom({ cookies })).toEqual({ age });
  });
});

describe('isAdult', () => {
  it('is true only after answering yes', () => {
    expect(isAdult({ age: 'adult' })).toBe(true);
    expect(isAdult({ age: 'minor' })).toBe(false);
    expect(isAdult({ age: 'unknown' })).toBe(false);
  });
});
