import { describe, expect, it } from 'vitest';
import { routes } from './routes';

describe('routes', () => {
  it('builds the shop URL with an optional category', () => {
    expect(routes.shop()).toBe('/shop');
    expect(routes.shop('snacks')).toBe('/shop?category=snacks');
  });

  it('builds the product URL with an optional size', () => {
    expect(routes.product('cola')).toBe('/products/cola');
    expect(routes.product('cola', 3)).toBe('/products/cola?size=3');
  });

  // covers auth-age-gate AC9, T10
  it('builds the login URL with an optional returnTo and tab', () => {
    expect(routes.login()).toBe('/login');
    expect(routes.login({ returnTo: '/checkout?step=2' })).toBe(
      '/login?returnTo=%2Fcheckout%3Fstep%3D2',
    );
    expect(routes.login({ tab: 'register' })).toBe('/login?tab=register');
  });

  // covers persistent-cart AC9, T13
  it('builds the cart URL', () => {
    expect(routes.cart()).toBe('/cart');
  });

  // covers checkout-order-history AC10, AC11, T7, T8
  it('builds the checkout and order history URLs', () => {
    expect(routes.checkout()).toBe('/checkout');
    expect(routes.orders()).toBe('/orders');
    expect(routes.orders(1)).toBe('/orders');
    expect(routes.orders(3)).toBe('/orders?page=3');
    expect(routes.order('MX-1042')).toBe('/orders/MX-1042');
  });

  it('builds the Build Your Box URL', () => {
    expect(routes.buildYourBox()).toBe('/build-your-box');
  });

  // covers review: the quick pick stores the fact that it was built, and the
  // event decides the box
  it("marks the event's own box with built, without a box", () => {
    expect(
      routes.buildYourBox({
        event: 'match-night',
        participants: 6,
        built: true,
      }),
    ).toBe('/build-your-box?participants=6&event=match-night&built=1');
  });

  it('a box chosen directly carries the box, not built', () => {
    expect(
      routes.buildYourBox({
        box: 'couples-games',
        participants: 2,
        event: 'date-night',
      }),
    ).toBe('/build-your-box?box=couples-games&participants=2&event=date-night');
  });

  // covers QA bug: the AI pick overwrote the quick pick's box
  it("keeps the AI tab's pick in its own params, apart from the quick pick's box", () => {
    expect(
      routes.buildYourBox({ tab: 'ai', aiBox: 'chill', aiParticipants: 3 }),
    ).toBe('/build-your-box?tab=ai&aiBox=chill&aiParticipants=3');
    expect(
      routes.buildYourBox({
        tab: 'ai',
        box: 'pre-game',
        participants: 8,
        event: 'pre-game',
        aiBox: 'chill',
        aiParticipants: 3,
      }),
    ).toBe(
      '/build-your-box?tab=ai&box=pre-game&participants=8&event=pre-game&aiBox=chill&aiParticipants=3',
    );
  });

  it("a box alone is the quick pick's box (a link from Home)", () => {
    expect(routes.buildYourBox({ box: 'chill' })).toBe(
      '/build-your-box?box=chill',
    );
  });

  it('opens the words tab, and leaves the default tab out of the URL', () => {
    expect(routes.buildYourBox({ tab: 'ai' })).toBe('/build-your-box?tab=ai');
    expect(routes.buildYourBox({ tab: 'pick' })).toBe('/build-your-box');
  });
});
