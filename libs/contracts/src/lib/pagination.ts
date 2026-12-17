export const DEFAULT_PAGE_LIMIT = 24;
export const MAX_PAGE_LIMIT = 100;

export interface PageQuery {
  /** 1-based. */
  page?: number;
  limit?: number;
}

/** Every paginated list answers with this envelope, even when it fits on one page. */
export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}
