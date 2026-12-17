import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

export type SearchParamsPatch = Record<string, string | undefined>;

/**
 * Changes several search parameters in one navigation and keeps every other
 * parameter (the updater form of `setSearchParams`); `undefined` removes one.
 * Two separate calls in one event would each start from the same URL, and the
 * second would undo the first.
 */
export function useSearchParamsPatch() {
  const [, setParams] = useSearchParams();
  return useCallback(
    (patch: SearchParamsPatch, { replace = false } = {}) =>
      setParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          for (const [name, value] of Object.entries(patch)) {
            if (value === undefined) updated.delete(name);
            else updated.set(name, value);
          }
          return updated;
        },
        { replace },
      ),
    [setParams],
  );
}

/** One search parameter as state. */
export function useSearchParam(name: string) {
  const [params] = useSearchParams();
  const patch = useSearchParamsPatch();
  const value = params.get(name) ?? undefined;
  const setValue = useCallback(
    (next: string | undefined, options?: { replace?: boolean }) =>
      patch({ [name]: next }, options),
    [name, patch],
  );
  return [value, setValue] as const;
}
