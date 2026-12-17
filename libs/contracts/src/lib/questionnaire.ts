import type { BoxDetail, BoxSummary } from './box';

/** The first question's choices: the kind of night, mapped to a ready-made box. */
export interface EventType {
  urlName: string;
  title: string;
  /** One line on why its box fits, from the approved design. */
  reason: string;
  /** The box's fixed count (Date Night is always 2); null = ask how many. */
  fixedParticipants: number | null;
  /** The event's box as the carousel names and draws it. */
  box: Pick<BoxSummary, 'urlName' | 'name' | 'imagePath'>;
}

/** GET /api/recommendation query: `participants` defaults like a box's. */
export interface RecommendationQuery {
  eventType: string;
  participants?: number;
}

export interface Recommendation {
  /** Packed exactly as GET /api/boxes/:urlName packs it. */
  box: BoxDetail;
  /** Another box to offer instead (Couples Games for Date Night), or null. */
  alternative: BoxSummary | null;
}
