import {
  type FocusEvent,
  type KeyboardEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { routes } from '../../../../lib/routes';
import { Button } from '../../../../ui/button';
import { ButtonLink } from '../../../../ui/button-link';
import { TextLink } from '../../../../ui/text-link';
import { AUTH_COPY } from '../../copy';
import {
  accountMenuClass,
  logoutErrorClass,
  menuItemClass,
  menuLinkClass,
} from './constants';

type Customer = {
  firstName: string;
  /** A logout is on its way. */
  pending: boolean;
  /** The last logout failed on the server; the customer is still signed in. */
  logoutFailed: boolean;
  onLogout: () => void;
  onLogoutAll: () => void;
};

/** Who the header shows: nobody yet, a guest, or the logged-in customer. */
export type HeaderAccountState =
  | { kind: 'checking' }
  | { kind: 'guest'; loginHref: string }
  | ({ kind: 'customer' } & Customer);

export type HeaderAccountProps = { account: HeaderAccountState };

/** "התחברות" for a guest; for a customer a "שלום, {name}" menu with their orders and the two logouts. */
export function HeaderAccount({ account }: HeaderAccountProps) {
  switch (account.kind) {
    // Nothing until the refresh answers, so a customer never sees "התחברות" flash
    case 'checking':
      return null;
    case 'guest':
      return (
        <TextLink
          to={account.loginHref}
          className="text-body no-underline hover:underline"
        >
          {AUTH_COPY.header.login}
        </TextLink>
      );
    case 'customer':
      return <CustomerMenu {...account} />;
  }
}

function CustomerMenu({
  firstName,
  pending,
  logoutFailed,
  onLogout,
  onLogoutAll,
}: Customer) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    buttonRef.current?.focus();
  }

  // Tabbing or clicking away closes it, like any disclosure
  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }

  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className="relative" onBlur={onBlur}>
      <Button
        ref={buttonRef}
        variant="ghost"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
        className="px-3 text-ink hover:text-brand"
      >
        {AUTH_COPY.header.greeting(firstName)}
        <span aria-hidden="true"> ▾</span>
      </Button>
      {open && (
        <div id={menuId} className={accountMenuClass}>
          <ButtonLink
            variant="ghost"
            to={routes.orders()}
            onClick={() => setOpen(false)}
            onKeyDown={onKeyDown}
            className={menuLinkClass}
          >
            {AUTH_COPY.header.orders}
          </ButtonLink>
          <Button
            variant="ghost"
            disabled={pending}
            onClick={choose(onLogout)}
            onKeyDown={onKeyDown}
            className={menuItemClass}
          >
            {AUTH_COPY.header.logout}
          </Button>
          <Button
            variant="ghost"
            disabled={pending}
            onClick={choose(onLogoutAll)}
            onKeyDown={onKeyDown}
            className={menuItemClass}
          >
            {AUTH_COPY.header.logoutAll}
          </Button>
        </div>
      )}
      {logoutFailed && !open && (
        <p role="alert" className={logoutErrorClass}>
          {AUTH_COPY.header.logoutFailed}
        </p>
      )}
    </div>
  );
}
