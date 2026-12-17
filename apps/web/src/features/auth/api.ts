import type {
  AuthResponse,
  AuthUser,
  LoginRequest,
  RegisterRequest,
} from '@mixbox/contracts';
import { getAccessToken, setAccessToken } from '../../lib/access-token';
import {
  getJson,
  hasStatus,
  postJson,
  refreshAccessToken,
  type RequestOptions,
} from '../../lib/api-client';

async function signIn(path: string, body: unknown): Promise<AuthUser> {
  const session = await postJson<AuthResponse>(path, body);
  setAccessToken(session.accessToken);
  return session.user;
}

// The API accepts only application/json, and an empty POST isn't JSON
const EMPTY_BODY = {};

export const authApi = {
  login: (body: LoginRequest) => signIn('/auth/login', body),
  register: (body: RegisterRequest) => signIn('/auth/register', body),
  logout: () => postJson<void>('/auth/logout', EMPTY_BODY),
  logoutAll: () => postJson<void>('/auth/logout-all', EMPTY_BODY),
  /**
   * Who is logged in, or null for a guest. Without a token in memory (a new
   * page load) the refresh cookie is the only way to know: no cookie is a
   * 204 (null), a refused one a 401 (also null, the session ended).
   */
  currentUser: async (options?: RequestOptions): Promise<AuthUser | null> => {
    try {
      if (getAccessToken()) {
        return await getJson<AuthUser>('/auth/me', options);
      }
      return (await refreshAccessToken())?.user ?? null;
    } catch (error) {
      if (hasStatus(error, 401)) return null;
      throw error;
    }
  },
};
