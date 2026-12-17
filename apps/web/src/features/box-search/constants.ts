import { BOX_SEARCH_COPY } from './copy';

/** How long each search step stays current before the next one. */
export const SEARCH_STEP_MS = 800;

/** How many steps the search shows. */
export const SEARCH_STEP_COUNT = BOX_SEARCH_COPY.steps.length;

/**
 * An answer (or an error) shows no sooner than this after the search
 * started, so the steps read as work and the screen doesn't flash.
 */
export const SEARCH_MIN_MS = SEARCH_STEP_MS * SEARCH_STEP_COUNT;
