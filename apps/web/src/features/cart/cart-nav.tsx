import { HeaderCartLink } from './components/header-cart-link';
import { useCart } from './hooks';

/** The header's cart link, wired to the cart. */
export function CartNav() {
  const cart = useCart();
  return <HeaderCartLink count={cart.data?.totals.itemCount} />;
}
