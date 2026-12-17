import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseParticipants } from '../../lib/box-lines';
import {
  BUILD_TABS,
  BUILT,
  type BuildTab,
  SEARCH_PARAMS,
} from '../../lib/routes';
import { useSearchParamsPatch } from '../../lib/use-search-param';
import { questionnaireApi } from './api';
import { questionnaireKeys } from './query-keys';

export function useEventTypes() {
  return useQuery({
    queryKey: questionnaireKeys.eventTypes(),
    queryFn: ({ signal }) => questionnaireApi.eventTypes({ signal }),
  });
}

/**
 * The event's box packed for the count: the carousel's "מה בבוקס" and, once
 * built, the detailed box. While a new count loads, the same event's last
 * answer stays on screen; another event never stands in.
 */
export function useRecommendation(
  eventType: string | undefined,
  participants: number,
) {
  return useQuery({
    queryKey: questionnaireKeys.recommendation(eventType ?? '', participants),
    queryFn: ({ signal }) =>
      questionnaireApi.recommendation(eventType ?? '', participants, {
        signal,
      }),
    enabled: eventType !== undefined,
    placeholderData: (previous, previousQuery) =>
      keyedName(previousQuery?.queryKey) === eventType
        ? keepPreviousData(previous)
        : undefined,
  });
}

/** A box chosen directly (an AI pick, the Date Night alternative, a link from Home). */
export function useBox(urlName: string | undefined, participants: number) {
  return useQuery({
    queryKey: questionnaireKeys.box(urlName ?? '', participants),
    queryFn: ({ signal }) =>
      questionnaireApi.box(urlName ?? '', participants, { signal }),
    enabled: urlName !== undefined,
    placeholderData: (previous, previousQuery) =>
      keyedName(previousQuery?.queryKey) === urlName
        ? keepPreviousData(previous)
        : undefined,
  });
}

/** The event or box in a packed box's key, which ends with it and the count. */
const keyedName = (queryKey: readonly unknown[] | undefined) =>
  queryKey?.at(-2);

const isBuildTab = (value: string | null): value is BuildTab =>
  BUILD_TABS.some((tab) => tab === value);

/**
 * Everything the screen remembers lives in the URL, so a link opens the same
 * tab, slide, count and box. Each tab has its own box, so one never
 * overwrites the other:
 * - the quick pick: `event` and `participants`, plus `built` once "בנו לי
 *   בוקס" was pressed (the event decides the box), or `box` for a box chosen
 *   directly (the Date Night switch, a link from Home);
 * - the search: its opened pick, `aiBox` and `aiParticipants`.
 */
export function useBuildState() {
  const [params] = useSearchParams();
  const patch = useSearchParamsPatch();
  const value = (key: string) => params.get(key) ?? undefined;
  const tab = params.get(SEARCH_PARAMS.tab);

  return {
    tab: isBuildTab(tab) ? tab : ('pick' as const),
    event: value(SEARCH_PARAMS.event),
    /** "בנו לי בוקס" was pressed: the shown event's own box. */
    built: params.get(SEARCH_PARAMS.built) === BUILT,
    box: value(SEARCH_PARAMS.box),
    participants: parseParticipants(value(SEARCH_PARAMS.participants)),
    aiBox: value(SEARCH_PARAMS.aiBox),
    aiParticipants: parseParticipants(value(SEARCH_PARAMS.aiParticipants)),
    setTab: useCallback(
      (next: BuildTab) =>
        patch({ [SEARCH_PARAMS.tab]: next === 'pick' ? undefined : next }),
      [patch],
    ),
    /** Another slide: the shown event changes, and no box is built for it yet. */
    chooseEvent: useCallback(
      (urlName: string) =>
        patch(
          {
            [SEARCH_PARAMS.event]: urlName,
            [SEARCH_PARAMS.built]: undefined,
            [SEARCH_PARAMS.box]: undefined,
          },
          { replace: true },
        ),
      [patch],
    ),
    setParticipants: useCallback(
      (count: number) =>
        patch(
          { [SEARCH_PARAMS.participants]: String(count) },
          { replace: true },
        ),
      [patch],
    ),
    /** The search's opened pick, repacked for a new count. */
    setAiParticipants: useCallback(
      (count: number) =>
        patch(
          { [SEARCH_PARAMS.aiParticipants]: String(count) },
          { replace: true },
        ),
      [patch],
    ),
    /**
     * "בנו לי בוקס": build the event's box. The event decides which box, so
     * the URL keeps the fact (built) and drops a box chosen directly.
     */
    build: useCallback(
      (event: string) =>
        patch({
          [SEARCH_PARAMS.event]: event,
          [SEARCH_PARAMS.built]: BUILT,
          [SEARCH_PARAMS.box]: undefined,
        }),
      [patch],
    ),
    /**
     * Open an AI pick, packed for `participants`, on the search's tab; the
     * quick pick's box, event and count stay as they are.
     */
    showBox: useCallback(
      (urlName: string, participants: number) =>
        patch({
          [SEARCH_PARAMS.aiBox]: urlName,
          [SEARCH_PARAMS.aiParticipants]: String(participants),
        }),
      [patch],
    ),
  };
}
