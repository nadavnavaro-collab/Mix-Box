import type { BoxSummary } from '@mixbox/contracts';
import { getJson, type RequestOptions } from '../../lib/api-client';

export const homeApi = {
  boxes: (options?: RequestOptions) =>
    getJson<BoxSummary[]>('/boxes', options),
};
