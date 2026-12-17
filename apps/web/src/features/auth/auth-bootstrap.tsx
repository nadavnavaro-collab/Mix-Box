import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect } from 'react';
import { onSessionEnded } from '../../lib/access-token';
import { cartKeys } from '../cart/query-keys';
import { useMe } from './hooks';
import { authKeys } from './query-keys';

export type AuthBootstrapProps = { children: ReactNode };

/**
 * Starts restoring the login as the app loads (the refresh cookie, once), and
 * forgets the cached user (and refetches the cart, now the guest's) whenever
 * the API client ends the session. The app
 * renders meanwhile: guests don't wait, and protected pages wait in RequireAuth.
 */
export function AuthBootstrap({ children }: AuthBootstrapProps) {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onSessionEnded(() => {
        queryClient.setQueryData(authKeys.me(), null);
        void queryClient.invalidateQueries({ queryKey: cartKeys.all });
      }),
    [queryClient],
  );
  useMe();
  return children;
}
