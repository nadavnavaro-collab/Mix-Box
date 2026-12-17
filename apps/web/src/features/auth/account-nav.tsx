import { useLocation } from 'react-router-dom';
import { ROUTE_PATTERNS, routes, SEARCH_PARAMS } from '../../lib/routes';
import {
  HeaderAccount,
  type HeaderAccountState,
} from './components/header-account';
import { useLogout, useLogoutAll, useMe } from './hooks';

/** The header's account corner, wired to the login state. */
export function AccountNav() {
  const me = useMe();
  const logout = useLogout();
  const logoutAll = useLogoutAll();
  const { pathname, search } = useLocation();
  const here = `${pathname}${search}`;
  // The login link keeps the page the guest is on, to come back to; on the
  // login page itself it keeps the returnTo already there
  const loginHref =
    pathname === ROUTE_PATTERNS.login
      ? routes.login({
          returnTo:
            new URLSearchParams(search).get(SEARCH_PARAMS.returnTo) ??
            undefined,
        })
      : routes.login({ returnTo: here });

  return (
    <HeaderAccount
      account={headerAccountState({
        isPending: me.isPending,
        firstName: me.data?.firstName,
        loginHref,
        pending: logout.isPending || logoutAll.isPending,
        logoutFailed: logout.isError || logoutAll.isError,
        onLogout: () => logout.mutate(),
        onLogoutAll: () => logoutAll.mutate(),
      })}
    />
  );
}

type AccountStateInput = {
  isPending: boolean;
  firstName?: string;
  loginHref: string;
  pending: boolean;
  logoutFailed: boolean;
  onLogout: () => void;
  onLogoutAll: () => void;
};

function headerAccountState({
  isPending,
  firstName,
  loginHref,
  ...actions
}: AccountStateInput): HeaderAccountState {
  if (isPending) return { kind: 'checking' };
  if (firstName === undefined) return { kind: 'guest', loginHref };
  return { kind: 'customer', firstName, ...actions };
}
