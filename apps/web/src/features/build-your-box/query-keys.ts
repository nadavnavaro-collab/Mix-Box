import { viewerScoped } from '../../lib/query-keys';

/**
 * Every Build Your Box key. The event list is the same for every viewer; a
 * packed box (the recommendation, a box chosen directly) changes contents and
 * price with the viewer's age, so those keys sit under `viewerScoped`.
 */
export const questionnaireKeys = {
  /** The same for every viewer, so outside `viewerScoped`. */
  eventTypes: () => ['questionnaire', 'event-types'] as const,
  /** The packed boxes, refreshed when the viewer's age is declared. */
  packed: [...viewerScoped, 'questionnaire'] as const,
  recommendation: (eventType: string, participants: number) =>
    [
      ...questionnaireKeys.packed,
      'recommendation',
      eventType,
      participants,
    ] as const,
  box: (urlName: string, participants: number) =>
    [...questionnaireKeys.packed, 'box', urlName, participants] as const,
};
