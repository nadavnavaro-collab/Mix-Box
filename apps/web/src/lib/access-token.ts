/**
 * The access token lives only in this module's memory: web storage is
 * readable by any script on the page, so an XSS could steal it from there.
 * A reload loses it on purpose; the httpOnly refresh cookie brings it back.
 */
let accessToken: string | null = null;
const listeners = new Set<() => void>();

export const getAccessToken = (): string | null => accessToken;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** Called when the login is gone (logout, a refused refresh, any other 401). */
export function onSessionEnded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function endSession(): void {
  accessToken = null;
  for (const listener of listeners) listener();
}
