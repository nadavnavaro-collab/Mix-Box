import { Link } from 'react-router-dom';
import { routes } from '../../../../lib/routes';
import { CART_COPY } from '../../copy';

export type HeaderCartLinkProps = {
  /** Loose packages plus one per box; undefined while the cart loads. */
  count?: number;
};

/** The header's "סל" with the item count; the count is in the link's name too. */
export function HeaderCartLink({ count }: HeaderCartLinkProps) {
  const copy = CART_COPY.header;
  return (
    <Link
      to={routes.cart()}
      aria-label={copy.label(count)}
      className="inline-flex min-h-11 items-center gap-2 text-body font-medium text-ink no-underline hover:text-brand"
    >
      {copy.link}
      {count !== undefined && (
        <span
          aria-hidden="true"
          className="min-w-6 rounded-full bg-brand px-2 py-0.5 text-center text-caption font-bold text-white"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
