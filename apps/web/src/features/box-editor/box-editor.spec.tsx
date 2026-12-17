import type {
  BoxDetail,
  BoxItem,
  BoxQuote,
  BoxQuoteRequest,
} from '@mixbox/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boxItem, preGameFor } from '../../testing/box-fixtures';
import {
  categories,
  colaDetail,
  tonic,
  variant,
} from '../../testing/catalog-fixtures';
import { BoxEditor, type BoxEditorProps } from './box-editor';
import { savedEditKey } from './saved-edit';

const box = preGameFor(7);

/** The item a quote shows for a size: the box's own, one of its other sizes, or an option's. */
function itemFor(packed: BoxDetail, variantId: number): BoxItem {
  const items = packed.lines.flatMap((line) => [
    ...line.items,
    ...line.options.flatMap((option) => option.items),
  ]);
  const own = items.find((i) => i.variant.id === variantId);
  if (own) return own;
  const sized = items.find((i) => i.sizes.some((s) => s.id === variantId));
  const size = sized?.sizes.find((s) => s.id === variantId);
  return sized && size ? { ...sized, variant: size } : items[0];
}

/** The quote answers with a 12% discount while all of the box's groups are in it. */
function quoteFor(request: BoxQuoteRequest, packed: BoxDetail = box): BoxQuote {
  const lines = request.lines.map(({ variantId, packages }) => {
    const item = itemFor(packed, variantId);
    return { ...item, packages, total: packages * item.variant.price };
  });
  const regularTotal = lines.reduce((sum, line) => sum + line.total, 0);
  const full = lines.some((line) => line.group === 'SNACKS');
  const percent = full ? 12 : 0;
  const discount = Math.round((regularTotal * percent) / 100);
  return {
    lines,
    groups: [],
    full,
    regularTotal,
    price: {
      percent,
      discount,
      finalPrice: regularTotal - discount,
      floorApplies: false,
      next: null,
    },
  };
}

function renderEditor(
  packed: BoxDetail = box,
  scope?: string,
  addToCart?: BoxEditorProps['addToCart'],
) {
  const quotes: BoxQuoteRequest[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      const ok = (body: unknown) =>
        Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
      if (input === '/api/box-quote') {
        const request = JSON.parse(String(init?.body)) as BoxQuoteRequest;
        quotes.push(request);
        return ok(quoteFor(request, packed));
      }
      // "+ הוספה": the groups' categories, then their products (tonic)
      if (input === '/api/categories') return ok(categories);
      // "החלפה" on cola: the product, then its kind's products (tonic)
      if (input === '/api/products/cola') return ok(colaDetail);
      if (input.startsWith('/api/products?')) {
        return ok({ data: [tonic], total: 1, page: 1, limit: 100 });
      }
      return Promise.resolve({ ok: false, status: 404 });
    }),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <BoxEditor box={packed} scope={scope} addToCart={addToCart} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return quotes;
}

const summary = () =>
  screen.getByRole('complementary', { name: 'סיכום הבוקס' });

describe('BoxEditor', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('starts from the packed box and prices it with the discount', async () => {
    const quotes = renderEditor();
    expect(
      screen.getByRole('heading', { name: 'פרה־גיים · 7 משתתפים' }),
    ).toBeInTheDocument();
    expect(screen.getByText('קולה')).toBeInTheDocument();
    await waitFor(() => expect(summary()).toHaveTextContent('הנחת בוקס 12%'));
    expect(quotes[0]).toEqual({
      boxUrlName: 'pre-game',
      lines: [
        { variantId: 9, packages: 1 },
        { variantId: 1, packages: 4 },
        { variantId: 4, packages: 2 },
      ],
    });
    expect(
      screen.queryByRole('button', { name: 'החזרה לבוקס המומלץ' }),
    ).not.toBeInTheDocument();
  });

  it('re-prices a change, keeps it for the session, and restores the packed box', async () => {
    const quotes = renderEditor();
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף קולה 1.5 ל׳' }));
    expect(screen.getByLabelText('5 יחידות')).toBeInTheDocument();
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toContainEqual({
        variantId: 1,
        packages: 5,
      }),
    );
    expect(sessionStorage.getItem(savedEditKey('pre-game', 7))).toContain(
      '"packages":5',
    );
    fireEvent.click(screen.getByRole('button', { name: 'החזרה לבוקס המומלץ' }));
    expect(screen.getByLabelText('4 יחידות')).toBeInTheDocument();
    expect(sessionStorage.getItem(savedEditKey('pre-game', 7))).toBeNull();
  });

  it('asks before removing the last snack, which cancels the discount', async () => {
    renderEditor();
    await waitFor(() => expect(summary()).toHaveTextContent('הנחת בוקס 12%'));
    fireEvent.click(
      screen.getByRole('button', { name: 'להסיר את במבה מהבוקס' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(
      'הסרת הנשנוש האחרון תבטל את ההנחה של 12% על הבוקס',
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'להשאיר בבוקס' }),
    );
    expect(screen.getByText('במבה')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'להסיר את במבה מהבוקס' }),
    );
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'להסיר בכל זאת',
      }),
    );
    expect(screen.queryByText('במבה')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'נשנושים' })).getByText(
        'הקבוצה ריקה — אין הנחת בוקס',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(summary()).toHaveTextContent(/הבוקס לא מלא/));
  });

  // covers persistent-cart AC9, T13: the cart gets the box as edited now
  it('gives the cart button the edited box', async () => {
    const addToCart = vi.fn(() => <button type="button">לסל</button>);
    renderEditor(box, undefined, addToCart);
    expect(
      within(summary()).getByRole('button', { name: 'לסל' }),
    ).toBeInTheDocument();
    const packedLines = box.lines.flatMap((line) =>
      line.items.map((item) => ({
        variantId: item.variant.id,
        packages: item.packages,
      })),
    );
    expect(addToCart).toHaveBeenLastCalledWith({
      boxUrlName: box.urlName,
      participants: 7,
      lines: packedLines,
    });

    const [first] = packedLines;
    fireEvent.click(
      await screen
        .findAllByRole('button', { name: /^להוסיף / })
        .then((buttons) => buttons[0]),
    );
    await waitFor(() =>
      expect(addToCart).toHaveBeenLastCalledWith(
        expect.objectContaining({
          lines: expect.arrayContaining([
            { variantId: first.variantId, packages: first.packages + 1 },
          ]),
        }),
      ),
    );
  });

  it('removes without asking when it does not cost the discount', async () => {
    renderEditor();
    await waitFor(() => expect(summary()).toHaveTextContent('הנחת בוקס 12%'));
    fireEvent.click(
      screen.getByRole('button', { name: 'להסיר את קולה מהבוקס' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('קולה')).not.toBeInTheDocument();
  });

  it('asks for nothing per line until "החלפה" is opened', async () => {
    renderEditor();
    await waitFor(() => expect(summary()).toHaveTextContent('הנחת בוקס 12%'));
    const productCalls = () =>
      vi
        .mocked(fetch)
        .mock.calls.map(([url]) => String(url))
        .filter((url) => url.startsWith('/api/products'));
    expect(productCalls()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'החלפת קולה' }));
    await waitFor(() => expect(productCalls()).toEqual(['/api/products/cola']));
  });
});

/**
 * The reported bug's box: lemonade 1 ל׳ (size 22) has 6 in stock and 3 in the
 * box; the mocktail line's option makes up its rest with 5 more lemonade.
 */
const lemonade = (packages: number) =>
  boxItem({
    productId: 8,
    productName: 'לימונדה',
    productUrlName: 'lemonade',
    variant: variant({ id: 22, label: '1 ל׳', price: 990, inStock: 6 }),
    sizes: [variant({ id: 22, label: '1 ל׳', price: 990, inStock: 6 })],
    packages,
    total: packages * 990,
  });

const stockBox: BoxDetail = {
  ...preGameFor(7),
  lines: [
    {
      group: 'DRINKS',
      items: [
        boxItem({
          productName: 'קולה',
          sizes: [
            variant({ id: 1, label: '1.5 ל׳', inStock: 10 }),
            variant({ id: 3, label: '6×330 מ״ל', price: 2490, inStock: 2 }),
          ],
          packages: 4,
          total: 3560,
        }),
      ],
      kept: 1,
      lineTotal: 3560,
      notices: [],
      options: [],
    },
    {
      group: 'DRINKS',
      items: [
        boxItem({
          productId: 9,
          productName: 'מיקס מוקטיילים',
          productUrlName: 'mocktail-mix',
          variant: variant({ id: 9, label: '1 ל׳', inStock: 1 }),
          sizes: [variant({ id: 9, label: '1 ל׳', inStock: 1 })],
        }),
        boxItem({
          productId: 15,
          productName: 'סודה',
          productUrlName: 'soda',
          variant: variant({ id: 15, label: '1.5 ל׳', price: 590 }),
          sizes: [variant({ id: 15, label: '1.5 ל׳', price: 590 })],
          total: 590,
        }),
      ],
      kept: 1,
      lineTotal: 1480,
      notices: [],
      options: [{ productName: 'לימונדה', items: [lemonade(5)], total: 4950 }],
    },
    {
      group: 'DRINKS',
      items: [lemonade(3)],
      kept: 1,
      lineTotal: 2970,
      notices: [],
      options: [],
    },
    {
      group: 'SNACKS',
      items: [
        boxItem({
          productId: 4,
          productName: 'במבה',
          group: 'SNACKS',
          productUrlName: 'bamba',
          variant: variant({ id: 4, label: '×4' }),
          sizes: [variant({ id: 4, label: '×4' })],
          packages: 2,
          total: 1780,
        }),
      ],
      kept: 1,
      lineTotal: 1780,
      notices: [],
      options: [],
    },
  ],
  notices: [],
};

/** Every size's stock in the stock box, to check a request against. */
const stockById = new Map(
  stockBox.lines
    .flatMap((line) => [
      ...line.items,
      ...line.options.flatMap((option) => option.items),
    ])
    .flatMap((item) => item.sizes)
    .map((size) => [size.id, size.inStock]),
);

const withinStockOf = (request: BoxQuoteRequest | undefined) =>
  request?.lines.every(
    (line) => line.packages <= (stockById.get(line.variantId) ?? Infinity),
  );

describe('BoxEditor within stock', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  // covers shared-box-editor AC2, AC4; the reported 400 "only 6 of size 22 in stock"
  it('an option that lands on a line already in the box never asks for more than its stock', async () => {
    const quotes = renderEditor(stockBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    // The option takes the shopper's soda packages (4): 3 + 4 lemonade, above its 6
    const moreSoda = () =>
      screen.getByRole('button', { name: 'להוסיף סודה 1.5 ל׳' });
    fireEvent.click(moreSoda());
    fireEvent.click(moreSoda());
    fireEvent.click(moreSoda());
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toContainEqual({
        variantId: 15,
        packages: 4,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /להשלים את השאר עם לימונדה/ }),
    );
    expect(screen.queryByText('סודה')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toContainEqual({
        variantId: 22,
        packages: 6,
      }),
    );
    expect(quotes.every(withinStockOf)).toBe(true);
    expect(quotes.at(-1)?.lines.map((line) => line.variantId)).not.toContain(
      15,
    );
  });

  // covers shared-box-editor AC4: a size with less stock keeps only what it has
  it('a size change keeps the packages up to the new size stock', async () => {
    const quotes = renderEditor(stockBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: '6×330 מ״ל' }));
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toContainEqual({
        variantId: 3,
        packages: 2,
      }),
    );
    expect(quotes.every(withinStockOf)).toBe(true);
  });

  // covers shared-box-editor AC5: the picked product's size comes in with its stock
  it('replaces a line with the picked product, one package', async () => {
    const quotes = renderEditor(stockBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'החלפת קולה' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'להחליף בטוניק 1.5 ל׳' }),
    );
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toContainEqual({
        variantId: 5,
        packages: 1,
      }),
    );
    expect(quotes.at(-1)?.lines.map((line) => line.variantId)).not.toContain(1);
  });

  // covers shared-box-editor AC6: "+ הוספה" brings the picked size in with its stock
  it('adds the picked product to its group, one package', async () => {
    const quotes = renderEditor(stockBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'הוספת שתייה' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'להוסיף טוניק 1.5 ל׳ לבוקס' }),
    );
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toContainEqual({
        variantId: 5,
        packages: 1,
      }),
    );
  });

  // covers QA bug: "+ הוספה" said none remain while the group's products loaded
  it('"+ הוספה" shows loading until the products arrive, then the products', async () => {
    renderEditor(stockBox);
    fireEvent.click(screen.getByRole('button', { name: 'הוספת שתייה' }));
    const panel = screen.getByRole('region', { name: 'הוספת שתייה' });
    expect(within(panel).getByRole('status')).toHaveTextContent(
      'טוענים מוצרים…',
    );
    expect(
      screen.queryByText('כל המוצרים הזמינים בקבוצה כבר בבוקס.'),
    ).not.toBeInTheDocument();
    expect(
      await within(panel).findByRole('button', {
        name: 'להוסיף טוניק 1.5 ל׳ לבוקס',
      }),
    ).toBeInTheDocument();
    expect(within(panel).queryByRole('status')).not.toBeInTheDocument();
  });

  // covers QA bug: each Build Your Box tab keeps its own edit of the same box
  it("keeps the edit apart per scope, so the AI tab never takes the quick pick's", async () => {
    sessionStorage.setItem(
      savedEditKey('pre-game', 7),
      JSON.stringify([{ variantId: 1, packages: 2 }]),
    );
    const quotes = renderEditor(box, 'ai');
    await waitFor(() => expect(quotes).toHaveLength(1));
    expect(quotes[0].lines).toEqual([
      { variantId: 9, packages: 1 },
      { variantId: 1, packages: 4 },
      { variantId: 4, packages: 2 },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף קולה 1.5 ל׳' }));
    await waitFor(() => expect(quotes.length).toBeGreaterThan(1));
    expect(sessionStorage.getItem(savedEditKey('pre-game', 7, 'ai'))).toContain(
      '"packages":5',
    );
    expect(sessionStorage.getItem(savedEditKey('pre-game', 7))).toBe(
      '[{"variantId":1,"packages":2}]',
    );
  });

  // covers shared-box-editor AC8: a saved edit above today's stock comes down to it
  it('restores a saved edit within the stock the box knows now', async () => {
    sessionStorage.setItem(
      savedEditKey(stockBox.urlName, stockBox.participants),
      JSON.stringify([
        { variantId: 1, packages: 4 },
        { variantId: 22, packages: 9 },
        { variantId: 4, packages: 2 },
      ]),
    );
    const quotes = renderEditor(stockBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    expect(quotes[0].lines).toEqual([
      { variantId: 1, packages: 4 },
      { variantId: 22, packages: 6 },
      { variantId: 4, packages: 2 },
    ]);
  });
});

/**
 * The reported bug's box: bachelor party, 6 adults; sparkling wine sold out
 * completely, so white wine (size 21) stands in for all of it (kept 0), with
 * rosé (22) and red (20) offered instead.
 */
const wine = (id: number, name: string, inStock = 8) =>
  boxItem({
    productId: id,
    productName: name,
    productUrlName: `wine-${id}`,
    variant: variant({ id, label: '750 מ״ל', price: 4990, inStock }),
    sizes: [variant({ id, label: '750 מ״ל', price: 4990, inStock })],
    total: 4990,
  });

const wineBox: BoxDetail = {
  ...preGameFor(6),
  lines: [
    {
      group: 'DRINKS',
      items: [wine(21, 'יין לבן')],
      kept: 0,
      lineTotal: 4990,
      notices: [
        {
          kind: 'SUBSTITUTED',
          productName: 'יין מבעבע',
          replacementName: 'יין לבן',
        },
      ],
      options: [
        { productName: 'יין רוזה', items: [wine(22, 'יין רוזה')], total: 4990 },
        { productName: 'יין אדום', items: [wine(20, 'יין אדום')], total: 4990 },
      ],
    },
    preGameFor(6).lines[2],
  ],
};

describe('BoxEditor options', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  // covers option-replaces-rest: the reported "rosé added next to white wine"
  it('an option replaces the made-up item at the same quantity, not adds to it', async () => {
    const quotes = renderEditor(wineBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    fireEvent.click(
      screen.getByRole('button', { name: /להשלים את השאר עם יין רוזה/ }),
    );
    await waitFor(() => expect(quotes).toHaveLength(2));
    expect(quotes.at(-1)?.lines).toEqual([
      { variantId: 22, packages: 1 },
      { variantId: 4, packages: 2 },
    ]);
    await waitFor(() =>
      expect(screen.queryByText('יין לבן')).not.toBeInTheDocument(),
    );
  });

  // covers option-replaces-rest: the option's packages stop at its stock
  it('caps the option at its stock', async () => {
    const scarce: BoxDetail = {
      ...wineBox,
      lines: [
        {
          ...wineBox.lines[0],
          items: [{ ...wine(21, 'יין לבן'), packages: 3, total: 3 * 4990 }],
          options: [
            {
              productName: 'יין רוזה',
              items: [{ ...wine(22, 'יין רוזה', 2), packages: 3 }],
              total: 3 * 4990,
            },
          ],
        },
        wineBox.lines[1],
      ],
    };
    const quotes = renderEditor(scarce);
    await waitFor(() => expect(quotes).toHaveLength(1));
    fireEvent.click(
      screen.getByRole('button', { name: /להשלים את השאר עם יין רוזה/ }),
    );
    await waitFor(() => expect(quotes).toHaveLength(2));
    expect(quotes.at(-1)?.lines).toEqual([
      { variantId: 22, packages: 2 },
      { variantId: 4, packages: 2 },
    ]);
  });

  // covers option-keeps-quantity: the shopper raised white wine to 3, then
  // picked rosé — rosé replaces it at the shopper's 3, not the engine's 1
  it("an option takes the shopper's edited quantity of the item it replaces", async () => {
    const quotes = renderEditor(wineBox);
    await waitFor(() => expect(quotes).toHaveLength(1));
    const more = () =>
      screen.getByRole('button', { name: 'להוסיף יין לבן 750 מ״ל' });
    fireEvent.click(more());
    fireEvent.click(more());
    expect(screen.getByLabelText('3 יחידות')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /להשלים את השאר עם יין רוזה/ }),
    );
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toEqual([
        { variantId: 22, packages: 3 },
        { variantId: 4, packages: 2 },
      ]),
    );
    expect(screen.queryByText('יין לבן')).not.toBeInTheDocument();
  });

  // covers option-keeps-quantity: the kept quantity still stops at the stock
  it("caps the shopper's quantity at the option's stock", async () => {
    const scarceRose: BoxDetail = {
      ...wineBox,
      lines: [
        {
          ...wineBox.lines[0],
          options: [
            {
              productName: 'יין רוזה',
              items: [wine(22, 'יין רוזה', 2)],
              total: 4990,
            },
          ],
        },
        wineBox.lines[1],
      ],
    };
    const quotes = renderEditor(scarceRose);
    await waitFor(() => expect(quotes).toHaveLength(1));
    const more = () =>
      screen.getByRole('button', { name: 'להוסיף יין לבן 750 מ״ל' });
    fireEvent.click(more());
    fireEvent.click(more());
    fireEvent.click(
      screen.getByRole('button', { name: /להשלים את השאר עם יין רוזה/ }),
    );
    await waitFor(() =>
      expect(quotes.at(-1)?.lines).toEqual([
        { variantId: 22, packages: 2 },
        { variantId: 4, packages: 2 },
      ]),
    );
    expect(await screen.findByText('רק 2 יחידות זמינות')).toBeInTheDocument();
    expect(screen.queryByText('יין לבן')).not.toBeInTheDocument();
  });
});
