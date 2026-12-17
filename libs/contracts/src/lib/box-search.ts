/** The longest free-text request, after trimming. */
export const MAX_SEARCH_TEXT = 500;

/** The most boxes a search recommends. */
export const MAX_SEARCH_PICKS = 3;

/** A larger count from the model is capped here; the page's stepper goes higher. */
export const MAX_SEARCH_PARTICIPANTS = 30;

export interface BoxSearchRequest {
  /** The shopper's own words; sent to the model as data, never stored. */
  text: string;
}

/** A recommended box, shown with our own title and description, never the model's words. */
export interface BoxSearchPick {
  urlName: string;
  title: string;
  description: string;
  imagePath: string;
  /** The box's fixed count when it has one, else the search's. */
  participants: number;
}

export type BoxSearchResult =
  | {
      kind: 'picks';
      participants: number;
      /** No count in the text: the default was used. */
      participantsGuessed: boolean;
      /** Best first, 1 to `MAX_SEARCH_PICKS`. */
      picks: BoxSearchPick[];
    }
  | { kind: 'unclear' }
  | { kind: 'off-topic' };

/** The 503 message when the search can't answer; the quick pick still works. */
export const BOX_SEARCH_UNAVAILABLE = 'BOX_SEARCH_UNAVAILABLE';
