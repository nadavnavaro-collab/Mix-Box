import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { cartWith } from '../../testing/cart-fixtures';
import { Layout } from './layout';

// covers PR #55 review: a `/#how` link scrolls to its section
const scrollIntoView = vi.fn();

function reduceMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduce && query === '(prefers-reduced-motion: reduce)',
    })),
  );
}

function Home() {
  return <h2 id="how">איך זה עובד</h2>;
}

function Shop() {
  return <Link to="/#how">לאיך זה עובד</Link>;
}

function renderAt(path: string, home = <Home />) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={home} />
          <Route path="/shop" element={<Shop />} />
        </Route>
      </Routes>
    </MemoryRouter>,
    // The header's account link asks who is signed in
    { wrapper: withQueryClient(createTestQueryClient()) },
  );
}

beforeEach(() => {
  // A guest: no session, so the header shows the login link
  stubAuthApi({ 'POST /api/auth/refresh': { status: 204 } });
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
  reduceMotion(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Layout hash scrolling', () => {
  it('scrolls smoothly to the section the URL hash names', () => {
    renderAt('/#how');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
    expect(scrollIntoView.mock.contexts[0]).toBe(
      screen.getByRole('heading', { name: 'איך זה עובד' }),
    );
  });

  it('jumps without animation when the visitor prefers reduced motion', () => {
    reduceMotion(true);
    renderAt('/#how');
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto' });
  });

  it('does not scroll without a hash, or for a hash nothing on the page has', () => {
    renderAt('/');
    renderAt('/#nowhere');
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('scrolls after navigating to `/#how` from another page', () => {
    renderAt('/shop');
    fireEvent.click(screen.getByRole('link', { name: 'לאיך זה עובד' }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toHaveAttribute('id', 'how');
  });

  it('waits a frame for a section that renders after the page does', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => frames.push(callback)),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    function LateHome() {
      const [shown, setShown] = useState(false);
      useEffect(() => setShown(true), []);
      return shown ? <Home /> : null;
    }
    renderAt('/#how', <LateHome />);
    act(() => frames.forEach((frame) => frame(0)));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});

// covers persistent-cart AC9, T14
describe('Layout header', () => {
  it('links to the cart with its item count', async () => {
    stubAuthApi({
      'POST /api/auth/refresh': { status: 204 },
      'GET /api/cart': ok(cartWith()),
    });
    renderAt('/shop');
    expect(
      await screen.findByRole('link', { name: 'סל הקניות · 3 פריטים' }),
    ).toHaveAttribute('href', '/cart');
  });
});
