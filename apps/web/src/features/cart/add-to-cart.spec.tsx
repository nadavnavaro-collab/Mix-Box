import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { cartWith } from '../../testing/cart-fixtures';
import { variant } from '../../testing/catalog-fixtures';
import { AddBoxButton, AddItemButton } from './add-to-cart';
import { cartKeys } from './query-keys';

// covers persistent-cart AC9, T13: the live buttons, wired to the cart

function renderWithCart(ui: ReactNode) {
  const client = createTestQueryClient();
  const Wrapper = withQueryClient(client);
  const wrap = (node: ReactNode) => (
    <Wrapper>
      <MemoryRouter>{node}</MemoryRouter>
    </Wrapper>
  );
  const { rerender } = render(wrap(ui));
  return Object.assign(client, {
    rerenderWith: (node: ReactNode) => rerender(wrap(node)),
  });
}

const added = () =>
  waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('נוסף לסל'),
  );

const box = {
  boxUrlName: 'pre-game',
  participants: 4,
  lines: [{ variantId: 9, packages: 2 }],
};

describe('AddItemButton', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('adds one of the size and says so, with a link to the cart', async () => {
    const api = stubAuthApi({ 'POST /api/cart/items': ok(cartWith()) });
    const client = renderWithCart(
      <AddItemButton variant={variant({ id: 3, inStock: 5 })} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('נוסף לסל'),
    );
    expect(api.sent('POST /api/cart/items')).toEqual([
      { variantId: 3, quantity: 1 },
    ]);
    expect(client.getQueryData(cartKeys.cart())).toEqual(cartWith());
  });

  it('shows how many are left when the stock is short', async () => {
    stubAuthApi({
      'POST /api/cart/items': {
        status: 409,
        body: {
          statusCode: 409,
          code: 'STOCK_EXCEEDED',
          message: '',
          variantId: 3,
          available: 2,
        },
      },
    });
    renderWithCart(<AddItemButton variant={variant({ id: 3, inStock: 5 })} />);

    fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('נשארו רק 2 במלאי'),
    );
  });

  // covers persistent-cart AC9 — review: "נוסף לסל" never went away
  describe('the confirmation', () => {
    afterEach(() => vi.useRealTimers());

    it('goes after 3 seconds', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      stubAuthApi({ 'POST /api/cart/items': ok(cartWith()) });
      renderWithCart(<AddItemButton variant={variant({ id: 3 })} />);

      fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));
      await added();
      act(() => vi.advanceTimersByTime(2900));
      expect(screen.getByRole('status')).toHaveTextContent('נוסף לסל');
      act(() => vi.advanceTimersByTime(100));
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('goes when the size changes', async () => {
      stubAuthApi({ 'POST /api/cart/items': ok(cartWith()) });
      const client = renderWithCart(
        <AddItemButton variant={variant({ id: 3 })} />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));
      await added();
      client.rerenderWith(<AddItemButton variant={variant({ id: 4 })} />);
      await waitFor(() =>
        expect(screen.getByRole('status')).toBeEmptyDOMElement(),
      );
    });
  });

  it('is disabled for a sold-out size', () => {
    renderWithCart(<AddItemButton variant={variant({ id: 2, inStock: 0 })} />);
    expect(screen.getByRole('button', { name: 'אזל מהמלאי' })).toBeDisabled();
  });
});

describe('AddBoxButton', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('adds the box as it is now', async () => {
    const api = stubAuthApi({ 'POST /api/cart/boxes': ok(cartWith()) });
    renderWithCart(<AddBoxButton box={box} />);

    fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('נוסף לסל'),
    );
    expect(api.sent('POST /api/cart/boxes')).toEqual([box]);
  });

  it('names the box limit when the cart is full', async () => {
    stubAuthApi({
      'POST /api/cart/boxes': {
        status: 409,
        body: { statusCode: 409, code: 'TOO_MANY_BOXES', message: '' },
      },
    });
    renderWithCart(<AddBoxButton box={box} />);

    fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'אפשר להחזיק עד 10 בוקסים בסל',
      ),
    );
  });

  // covers persistent-cart AC9 — review: "נוסף לסל" stayed on an edited box
  it('drops the confirmation when the box changes', async () => {
    stubAuthApi({ 'POST /api/cart/boxes': ok(cartWith()) });
    const client = renderWithCart(<AddBoxButton box={box} />);

    fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));
    await added();
    client.rerenderWith(<AddBoxButton box={{ ...box }} />);
    expect(screen.getByRole('status')).toHaveTextContent('נוסף לסל');
    client.rerenderWith(
      <AddBoxButton box={{ ...box, lines: [{ variantId: 9, packages: 3 }] }} />,
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toBeEmptyDOMElement(),
    );
  });

  it('drops the confirmation 3 seconds after adding a box', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      stubAuthApi({ 'POST /api/cart/boxes': ok(cartWith()) });
      renderWithCart(<AddBoxButton box={box} />);
      fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));
      await added();
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    } finally {
      vi.useRealTimers();
    }
  });

  it('is disabled for an empty box', () => {
    renderWithCart(<AddBoxButton box={{ ...box, lines: [] }} />);
    expect(screen.getByRole('button', { name: 'הוספה לסל' })).toBeDisabled();
  });
});
