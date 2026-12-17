import type { AuthUser } from '@mixbox/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { endSession } from '../../lib/access-token';
import { cartKeys } from '../cart/query-keys';
import { authApi } from './api';
import { authKeys } from './query-keys';

/**
 * The logged-in customer, null for a guest. Fetched once per page load and
 * then kept in step by login, logout and an ended session, so it never goes
 * stale on its own. Never retried: the first call may be the refresh, and
 * a refresh is never repeated.
 */
export function useMe() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => authApi.currentUser({ signal }),
    staleTime: Infinity,
    retry: false,
  });
}

/**
 * The user changes at login, and so does the cart: the server has joined
 * the guest cart into the customer's. The 18+ answer stays in its own
 * cookie, so the catalog cache is still right.
 */
function useSignIn<T>(signIn: (body: T) => Promise<AuthUser>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signIn,
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me(), user);
      void queryClient.invalidateQueries({ queryKey: cartKeys.all });
    },
  });
}

export const useLogin = () => useSignIn(authApi.login);
export const useRegister = () => useSignIn(authApi.register);

/**
 * The login is forgotten here only once the server confirms: after a failure
 * the Supabase session may still be alive, so the customer stays signed in
 * and sees the error (`isError`) to try again. An ended session (a 401 the
 * refresh can't fix) is already signed out by the API client.
 */
function useSignOut(signOut: () => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      endSession();
      queryClient.setQueryData(authKeys.me(), null);
      // The customer's cart stays with the account; this browser is a guest again
      void queryClient.invalidateQueries({ queryKey: cartKeys.all });
    },
  });
}

export const useLogout = () => useSignOut(authApi.logout);
export const useLogoutAll = () => useSignOut(authApi.logoutAll);
