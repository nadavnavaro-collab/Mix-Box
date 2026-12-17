import type { BoxSearchRequest, BoxSearchResult } from '@mixbox/contracts';
import { postJson } from '../../lib/api-client';

export const boxSearchApi = {
  search: (text: string) =>
    postJson<BoxSearchResult>('/box-search', {
      text,
    } satisfies BoxSearchRequest),
};
