import { AuthErrorCode, type AuthResponse } from '@mixbox/contracts';
import { endSession, getAccessToken, setAccessToken } from './access-token';

/** A non-2xx answer, so callers can tell 404 or 503 from a network failure. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** The `code` of an error body that has one (`EMAIL_TAKEN`, `TOKEN_EXPIRED`…). */
    readonly code?: string,
    /** The error body, for the fields some codes carry (`STOCK_EXCEEDED`'s `available`). */
    readonly body?: object,
  ) {
    super(`API answered ${status}`);
  }
}

export type RequestOptions = { signal?: AbortSignal };

function appendParams(params: URLSearchParams, query: object, prefix?: string) {
  for (const [key, value] of Object.entries(query)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (value !== null && typeof value === 'object') {
      appendParams(params, value, name);
    } else if (value !== undefined && value !== null && value !== '') {
      params.set(name, String(value));
    }
  }
}

/**
 * `path` plus the defined values as a query string, nested objects in
 * brackets: `{ filters: { category: 'snacks' } }` →
 * `/products?filters[category]=snacks` (how the API reads it).
 */
export function withQuery(path: string, query: object): string {
  const params = new URLSearchParams();
  appendParams(params, query);
  const search = params.toString().replace(/%5B/g, '[').replace(/%5D/g, ']');
  return search ? `${path}?${search}` : path;
}

const REFRESH_PATH = '/api/auth/refresh';

async function errorBody(response: Response): Promise<object | undefined> {
  try {
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null ? body : undefined;
  } catch {
    return undefined;
  }
}

const codeOf = (body: object | undefined) =>
  body && 'code' in body ? String(body.code) : undefined;

async function apiError(response: Response): Promise<ApiError> {
  const body = await errorBody(response);
  return new ApiError(response.status, codeOf(body), body);
}

let refreshing: Promise<AuthResponse | null> | null = null;

/**
 * Trades the httpOnly refresh cookie for a new access token, or null when
 * there is no cookie (the API answers 204: a guest, not an error). Every
 * caller that asks while one is in flight shares it: Supabase rotates the
 * refresh token, so two parallel refreshes would race for the same cookie.
 * A failed refresh is never retried; it ends the session. So does a 204
 * while a token is in memory: the cookie is gone, and so is the login.
 */
export function refreshAccessToken(): Promise<AuthResponse | null> {
  refreshing ??= (async () => {
    try {
      // The API takes JSON only (no form can post it cross-site); the browser adds Origin
      const response = await fetch(REFRESH_PATH, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (response.status === 204) {
        if (getAccessToken() !== null) endSession();
        return null;
      }
      if (!response.ok) {
        const error = await apiError(response);
        if (error.status === 401) endSession();
        throw error;
      }
      const session = (await response.json()) as AuthResponse;
      setAccessToken(session.accessToken);
      return session;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

function send(path: string, init: RequestInit, token: string | null) {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`/api${path}`, { ...init, credentials: 'include', headers });
}

/**
 * Same-origin `/api`, cookies and the access token included. Only
 * `TOKEN_EXPIRED` earns a refresh and one repeat of the request; any other
 * 401 means the login is gone.
 */
async function request(path: string, init: RequestInit): Promise<Response> {
  const sentWith = getAccessToken();
  let response = await send(path, init, sentWith);
  if (response.status !== 401) return response;

  const code = codeOf(await errorBody(response));
  if (code !== AuthErrorCode.TOKEN_EXPIRED) {
    endSession();
    throw new ApiError(401, code);
  }
  // Another request may have refreshed while this one was on its way
  if (getAccessToken() === sentWith && !(await refreshAccessToken())) {
    // No cookie any more: refreshAccessToken has already ended the session
    throw new ApiError(401, AuthErrorCode.UNAUTHENTICATED);
  }
  response = await send(path, init, getAccessToken());
  if (response.status === 401) {
    endSession();
    throw await apiError(response);
  }
  return response;
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw await apiError(response);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/** Pass TanStack Query's `signal` so a stale request is cancelled. */
export async function getJson<T>(
  path: string,
  { signal }: RequestOptions = {},
): Promise<T> {
  return readJson<T>(await request(path, { signal }));
}

export const hasStatus = (error: unknown, status: number) =>
  error instanceof ApiError && error.status === status;

export const isNotFound = (error: unknown) => hasStatus(error, 404);

/** Retry network and 5xx errors twice; a 4xx answer won't change on retry. */
export const shouldRetry = (failureCount: number, error: unknown) =>
  !(error instanceof ApiError && error.status < 500) && failureCount < 2;

/** Headers a write needs beside the JSON type, e.g. `Idempotency-Key`. */
export type WriteOptions = { headers?: Record<string, string> };

async function sendJson<T>(
  method: 'POST' | 'PATCH' | 'PUT',
  path: string,
  body?: unknown,
  { headers }: WriteOptions = {},
): Promise<T> {
  return readJson<T>(
    await request(path, {
      method,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

/** A 204 answer resolves to `undefined`. */
export const postJson = <T>(
  path: string,
  body?: unknown,
  options?: WriteOptions,
): Promise<T> => sendJson<T>('POST', path, body, options);

export const patchJson = <T>(path: string, body: unknown): Promise<T> =>
  sendJson<T>('PATCH', path, body);

export const putJson = <T>(path: string, body: unknown): Promise<T> =>
  sendJson<T>('PUT', path, body);

/** A 204 answer resolves to `undefined`. */
export async function deleteJson<T>(path: string): Promise<T> {
  return readJson<T>(await request(path, { method: 'DELETE' }));
}
