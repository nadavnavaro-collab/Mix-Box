import type { AuthUser } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { routes } from '../../lib/routes';
import { PageState } from '../../ui/page-state';
import { useMe } from './hooks';

export type RequireAuthProps = {
  /**
   * The protected content, or a function of the signed-in customer (to key
   * their data by who they are); a layout route leaves it out and gets its
   * child route.
   */
  children?: ReactNode | ((user: AuthUser) => ReactNode);
};

/**
 * A layout route for pages that need a logged-in customer. It waits for the
 * login to be restored, then sends a guest to /login with the current path
 * (search and hash included) as `returnTo`.
 */
export function RequireAuth({ children }: RequireAuthProps) {
  const me = useMe();
  const { pathname, search, hash } = useLocation();

  if (me.isPending) return <PageState kind="loading" />;
  if (!me.data) {
    return (
      <Navigate
        to={routes.login({ returnTo: `${pathname}${search}${hash}` })}
        replace
      />
    );
  }
  if (typeof children === 'function') return children(me.data);
  return children ?? <Outlet />;
}
