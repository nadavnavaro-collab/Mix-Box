import { Link, NavLink, Outlet } from 'react-router-dom';
import { AccountNav } from '../../features/auth/account-nav';
import { CartNav } from '../../features/cart/cart-nav';
import { routes } from '../../lib/routes';
import { navLinkVariants } from './constants';
import { LAYOUT_COPY } from './copy';
import { SiteFooter } from './site-footer';
import { useScrollToHash } from './use-scroll-to-hash';
import { Wordmark } from './wordmark';

const navLink = ({ isActive }: { isActive: boolean }) =>
  navLinkVariants({ active: isActive });

/** Minimal for now; the full shell comes with storefront-shell. */
export function Layout() {
  useScrollToHash();
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 shadow-header backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link
            to={routes.home()}
            dir="ltr"
            aria-label={LAYOUT_COPY.homeLink}
            className="font-display text-section leading-none font-extrabold tracking-tight italic no-underline"
          >
            <Wordmark tone="dark" />
          </Link>
          <div className="flex flex-wrap items-center gap-7">
            <nav
              aria-label={LAYOUT_COPY.mainNav}
              className="flex gap-7 text-body font-medium"
            >
              <NavLink to={routes.home()} end className={navLink}>
                {LAYOUT_COPY.nav.home}
              </NavLink>
              <NavLink to={routes.buildYourBox()} className={navLink}>
                {LAYOUT_COPY.nav.boxes}
              </NavLink>
              <NavLink to={routes.shop()} className={navLink}>
                {LAYOUT_COPY.nav.shop}
              </NavLink>
            </nav>
            <CartNav />
            <AccountNav />
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-7 px-4 pt-8 pb-24 sm:px-8 sm:pt-10">
        <Outlet />
      </main>
      <SiteFooter />
    </>
  );
}
