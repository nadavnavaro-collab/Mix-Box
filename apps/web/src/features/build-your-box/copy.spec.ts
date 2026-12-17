import { describe, expect, it } from 'vitest';
import { QUESTIONNAIRE_COPY } from './copy';

describe('recommendationSentence', () => {
  it('names the box, the count, the games and the totals, with ו־ before the last', () => {
    expect(
      QUESTIONNAIRE_COPY.recommendationSentence('ערב ביר פונג', 14, {
        games: ['ערכת ביר פונג'],
        drinksLitres: 27.4,
        snacksKg: 1.6,
        iceKg: 7,
      }),
    ).toBe(
      'ערב ביר פונג ל־14 משתתפים: ערכת ביר פונג, 27.4 ל׳ שתייה, 1.6 ק״ג נשנושים ו־7 ק״ג קרח.',
    );
  });

  it('leaves out what the box doesn’t have', () => {
    expect(
      QUESTIONNAIRE_COPY.recommendationSentence('ערב זוגי', 2, {
        games: ['משחק שיחה'],
        drinksLitres: 0.75,
        snacksKg: 0,
        iceKg: 0,
      }),
    ).toBe('ערב זוגי ל־2 משתתפים: משחק שיחה ו־0.75 ל׳ שתייה.');
  });

  it('stays a sentence with nothing to list', () => {
    expect(
      QUESTIONNAIRE_COPY.recommendationSentence('ערב צ׳יל', 4, {
        games: [],
        drinksLitres: 0,
        snacksKg: 0,
        iceKg: 0,
      }),
    ).toBe('ערב צ׳יל ל־4 משתתפים.');
  });
});
