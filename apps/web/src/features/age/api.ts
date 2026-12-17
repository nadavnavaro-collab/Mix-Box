import type { AgeDeclaration, AgeStatusResponse } from '@mixbox/contracts';
import { getJson, postJson, type RequestOptions } from '../../lib/api-client';

export const ageApi = {
  status: (options?: RequestOptions) =>
    getJson<AgeStatusResponse>('/age-declaration', options),
  answer: (adult: boolean) =>
    postJson<AgeStatusResponse>('/age-declaration', {
      adult,
    } satisfies AgeDeclaration),
};
