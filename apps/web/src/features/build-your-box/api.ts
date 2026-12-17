import type { BoxDetail, EventType, Recommendation } from '@mixbox/contracts';
import { getJson, type RequestOptions, withQuery } from '../../lib/api-client';

export const questionnaireApi = {
  eventTypes: (options?: RequestOptions) =>
    getJson<EventType[]>('/event-types', options),
  recommendation: (
    eventType: string,
    participants: number,
    options?: RequestOptions,
  ) =>
    getJson<Recommendation>(
      withQuery('/recommendation', { eventType, participants }),
      options,
    ),
  /** A box chosen directly (an AI pick, an alternative, an old /boxes link). */
  box: (urlName: string, participants: number, options?: RequestOptions) =>
    getJson<BoxDetail>(
      withQuery(`/boxes/${encodeURIComponent(urlName)}`, { participants }),
      options,
    ),
};
