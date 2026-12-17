import type { EventType, Recommendation } from '@mixbox/contracts';
import { dateNight, preGameFor } from './box-fixtures';

/** Questionnaire data for the web tests. */

export const preGameEvent: EventType = {
  urlName: 'pre-game',
  title: 'פרה־גיים / מסיבת בית',
  reason: 'משחק מסיבה, בקבוק ומיקסרים, קשיות קוקטייל, קרח וכוסות.',
  fixedParticipants: null,
  box: {
    urlName: 'pre-game',
    name: 'Pre-Game Box',
    imagePath: '/boxes/pre-game.svg',
  },
};

export const dateNightEvent: EventType = {
  urlName: 'date-night',
  title: 'ערב זוגי',
  reason: 'משחק שיחה לזוגות, בקבוק יין, שוקולד מריר וכוסות יין לשניים.',
  fixedParticipants: 2,
  box: {
    urlName: 'date-night',
    name: 'Date Night Box',
    imagePath: '/boxes/date-night.svg',
  },
};

export const recommendationFor = (
  participants: number,
  alternative: Recommendation['alternative'] = null,
): Recommendation => ({ box: preGameFor(participants), alternative });

export const couplesGames = {
  ...dateNight,
  urlName: 'couples-games',
  title: 'משחקי זוגות',
};
