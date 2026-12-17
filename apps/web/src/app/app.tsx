import type { CartBoxRequest, Variant } from '@mixbox/contracts';
import { Outlet, Route, Routes } from 'react-router-dom';
import { AgeGate } from '../features/age/age-gate';
import { AgeNotice } from '../features/age/age-notice';
import { LoginRoute } from '../features/auth/login-page';
import { RequireAuth } from '../features/auth/require-auth';
import { BoxEditor } from '../features/box-editor/box-editor';
import { AddBoxButton, AddItemButton } from '../features/cart/add-to-cart';
import { CartRoute } from '../features/cart/cart-page';
import { BoxSearch } from '../features/box-search/box-search';
import { BuildYourBoxRoute } from '../features/build-your-box/build-your-box-page';
import { CheckoutRoute } from '../features/checkout/checkout-page';
import { ProductRoute } from '../features/catalog/product-page';
import { ShopRoute } from '../features/catalog/shop-page';
import { HomeRoute } from '../features/home/home-page';
import { OrderRoute } from '../features/orders/order-page';
import { OrdersRoute } from '../features/orders/orders-page';
import { ROUTE_PATTERNS } from '../lib/routes';
import { PageState } from '../ui/page-state';
import { Layout } from './layout/layout';

/** A size's cart button; a new size (a key) starts without the last result. */
const addSize = (size?: 'lg') => (variant: Variant) => (
  <AddItemButton key={variant.id} variant={variant} size={size} />
);

const addBox = (box: CartBoxRequest) => <AddBoxButton box={box} size="lg" />;

/**
 * Features meet here: the catalog routes sit behind the age feature's gate
 * and get its notice, and the catalog and the box editor get the cart's
 * buttons, so no feature imports another's components.
 */
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path={ROUTE_PATTERNS.home} element={<HomeRoute />} />
        <Route path={ROUTE_PATTERNS.login} element={<LoginRoute />} />
        {/* The catalog opens only after the age question is answered; so
            do the cart and checkout, whose 18+ lines need that answer */}
        <Route
          element={
            <AgeGate>
              <Outlet />
            </AgeGate>
          }
        >
          <Route
            path={ROUTE_PATTERNS.shop}
            element={
              <ShopRoute
                banner={<AgeNotice variant="shop" />}
                addToCart={addSize()}
              />
            }
          />
          <Route
            path={ROUTE_PATTERNS.buildYourBox}
            element={
              <BuildYourBoxRoute
                banner={<AgeNotice variant="boxes" />}
                notFoundHint={<AgeNotice variant="not-found" />}
                ai={(actions) => <BoxSearch {...actions} />}
                boxView={(box, busy, tab) => (
                  // Each tab keeps its own edit: the quick pick's under the
                  // original key, the AI tab's apart
                  <BoxEditor
                    key={`${tab}:${box.urlName}:${box.participants}`}
                    box={box}
                    busy={busy}
                    scope={tab === 'ai' ? 'ai' : undefined}
                    addToCart={addBox}
                  />
                )}
              />
            }
          />
          <Route path={ROUTE_PATTERNS.cart} element={<CartRoute />} />
          {/* A guest logs in and comes back; the server has joined their cart in */}
          <Route
            path={ROUTE_PATTERNS.checkout}
            element={
              <RequireAuth>
                {(user) => <CheckoutRoute customerId={user.id} />}
              </RequireAuth>
            }
          />
          <Route
            path={ROUTE_PATTERNS.product}
            element={
              <ProductRoute
                notFoundHint={<AgeNotice variant="not-found" />}
                addToCart={addSize('lg')}
              />
            }
          />
        </Route>
        {/* Read from the orders' own snapshots: no age question needed */}
        <Route
          path={ROUTE_PATTERNS.orders}
          element={
            <RequireAuth>
              {(user) => <OrdersRoute customerId={user.id} />}
            </RequireAuth>
          }
        />
        <Route
          path={ROUTE_PATTERNS.order}
          element={
            <RequireAuth>
              {(user) => <OrderRoute customerId={user.id} />}
            </RequireAuth>
          }
        />
        <Route path="*" element={<PageState kind="not-found" />} />
      </Route>
    </Routes>
  );
}

export default App;
