import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiReply,
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { cartWith, emptyCart, looseCola } from '../../testing/cart-fixtures';
import { orderView, reviewOf } from '../../testing/checkout-fixtures';
import { CheckoutRoute } from './checkout-page';

// covers checkout-order-history AC2, AC3, AC4, AC5, AC7, AC10, T7 (S4, S6, S10, S12, S16, S18)

type Routes = Record<string, ApiReply | (() => ApiReply | Promise<ApiReply>)>;

function renderCheckout(routes: Routes) {
  const api = stubAuthApi(routes);
  const Wrapper = withQueryClient(createTestQueryClient());
  render(
    <Wrapper>
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutRoute customerId="u1" />} />
          <Route path="/cart" element={<h1>הסל</h1>} />
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  );
  return api;
}

const ready: Routes = {
  'GET /api/cart': ok(cartWith()),
  'POST /api/checkout/validate': ok(reviewOf()),
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const keyOf = (init: RequestInit | undefined) =>
  new Headers(init?.headers).get('Idempotency-Key');

async function toFulfillment() {
  fireEvent.click(await screen.findByRole('button', { name: 'המשך למשלוח' }));
  await screen.findByRole('heading', { name: 'איך תרצו לקבל?' });
}

async function toPayment({ delivery = false } = {}) {
  await toFulfillment();
  if (delivery) fireEvent.click(screen.getByLabelText(/הוספת משלוח עד הבית/));
  fireEvent.click(button('המשך לסיכום'));
  await screen.findByRole('heading', { name: 'סיכום לפני תשלום' });
  fireEvent.click(button('המשך לתשלום'));
  await screen.findByRole('heading', { name: 'תשלום' });
}

function fillCard(number = '4242 4242 4242 4242') {
  fireEvent.change(screen.getByLabelText(/מספר כרטיס/), {
    target: { value: number },
  });
  fireEvent.change(screen.getByLabelText(/תוקף/), {
    target: { value: '12/30' },
  });
  fireEvent.change(screen.getByLabelText(/CVV/), { target: { value: '123' } });
}

const payButton = () => button(/^תשלום /);

describe('CheckoutRoute', () => {
  let keys = 0;
  beforeEach(() => {
    keys = 0;
    vi.spyOn(crypto, 'randomUUID').mockImplementation(
      () =>
        `00000000-0000-4000-8000-00000000000${++keys}` as `${string}-${string}-${string}-${string}-${string}`,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('review', () => {
    it('validates what the cart showed and says all is available', async () => {
      const api = renderCheckout(ready);

      expect(
        await screen.findByText('בדקנו מלאי ומחירים — הכל זמין.'),
      ).toBeInTheDocument();
      expect(api.sent('POST /api/checkout/validate')).toEqual([
        {
          shownTotal: 22980,
          shownLines: [
            { id: 'box:21', price: 18000 },
            { id: 'item:11', price: 4980 },
          ],
        },
      ]);
      expect(screen.getByText('פרה־גיים')).toBeInTheDocument();
      expect(screen.getByText('קולה')).toBeInTheDocument();
      expect(button('המשך למשלוח')).toBeEnabled();
    });

    it('lists what changed since the cart was shown, and still goes on', async () => {
      renderCheckout({
        ...ready,
        'POST /api/checkout/validate': ok(
          reviewOf({
            changes: [
              { id: 'item:11', was: 4980, now: 5480 },
              { id: 'total', was: 22980, now: 23480 },
            ],
          }),
        ),
      });

      const changes = await screen.findByRole('list', { name: 'מה השתנה' });
      expect(changes).toHaveTextContent('קולה');
      expect(changes).toHaveTextContent('49.80');
      expect(changes).toHaveTextContent('54.80');
      expect(changes).toHaveTextContent('הסכום הכולל');
      expect(
        screen.queryByText('בדקנו מלאי ומחירים — הכל זמין.'),
      ).not.toBeInTheDocument();
      expect(button('המשך למשלוח')).toBeEnabled();
    });

    it('says a line that is gone is gone', async () => {
      renderCheckout({
        ...ready,
        'POST /api/checkout/validate': ok(
          reviewOf({ changes: [{ id: 'item:11', was: 4980, now: null }] }),
        ),
      });
      expect(
        await screen.findByRole('list', { name: 'מה השתנה' }),
      ).toHaveTextContent('קולה: כבר לא בסל');
    });

    it('holds a cart with an issue back, with a way back to the cart', async () => {
      const flagged = cartWith({
        boxes: [],
        items: [looseCola({ issue: { code: 'out-of-stock' } })],
      });
      renderCheckout({
        'GET /api/cart': ok(flagged),
        'POST /api/checkout/validate': ok(
          reviewOf({
            cart: flagged,
            blockers: [{ code: 'LINE_ISSUE', id: 'item:11' }],
            canCheckout: false,
          }),
        ),
      });

      // covers prominent errors: a cart issue waits to be fixed, so a warning
      expect(
        await screen.findByRole('status', {
          name: 'אי אפשר להמשיך לתשלום עד שאלה יסודרו בסל:',
        }),
      ).toHaveTextContent('קולה');
      expect(button('המשך למשלוח')).toBeDisabled();
      expect(screen.getByRole('link', { name: 'חזרה לסל' })).toHaveAttribute(
        'href',
        '/cart',
      );
    });

    it('offers the shop for an empty cart, without validating', async () => {
      const api = renderCheckout({ 'GET /api/cart': ok(emptyCart) });
      expect(
        await screen.findByRole('heading', { name: 'הסל ריק' }),
      ).toBeInTheDocument();
      expect(api.callsTo('POST /api/checkout/validate')).toHaveLength(0);
    });

    it('offers a retry when the review fails', async () => {
      renderCheckout({
        'GET /api/cart': ok(cartWith()),
        'POST /api/checkout/validate': { status: 503 },
      });
      expect(
        await screen.findByRole('button', { name: 'לנסות שוב' }),
      ).toBeInTheDocument();
    });
  });

  describe('fulfillment', () => {
    it('starts with free pickup and the profile phone', async () => {
      renderCheckout(ready);
      await toFulfillment();

      expect(screen.getByLabelText(/איסוף עצמי/)).toBeChecked();
      expect(screen.getByText(/חינם · אלנבי 105, תל אביב/)).toBeInTheDocument();
      expect(screen.getByLabelText(/טלפון ליצירת קשר/)).toHaveValue(
        '0501234567',
      );
      expect(screen.getByLabelText(/טלפון ליצירת קשר/)).toHaveAttribute(
        'autocomplete',
        'tel',
      );
      expect(screen.queryByLabelText(/^עיר/)).not.toBeInTheDocument();
    });

    it('opens delivery with the profile address, its fee and how much more is free', async () => {
      renderCheckout(ready);
      await toFulfillment();
      fireEvent.click(screen.getByLabelText(/הוספת משלוח עד הבית/));

      expect(screen.getByLabelText(/^עיר/)).toHaveValue('תל אביב');
      expect(screen.getByLabelText(/^עיר/)).toHaveAttribute(
        'autocomplete',
        'address-level2',
      );
      expect(screen.getByLabelText(/^רחוב/)).toHaveValue('דיזנגוף');
      expect(screen.getByLabelText(/^רחוב/)).toHaveAttribute(
        'autocomplete',
        'address-line1',
      );
      expect(screen.getByLabelText(/^מספר בניין/)).toHaveValue('120');
      expect(screen.getByLabelText(/לשמור את הכתובת/)).not.toBeChecked();
      expect(screen.getByText(/\+.*30\.00/)).toBeInTheDocument();
      // 400 ₪ less the 229.80 ₪ cart
      expect(screen.getByText(/170\.20/)).toBeInTheDocument();
    });

    it('says delivery is free over 400 ₪', async () => {
      renderCheckout({
        ...ready,
        'POST /api/checkout/validate': ok(
          reviewOf({
            fulfillment: {
              ...reviewOf().fulfillment,
              pickup: { fee: 0, total: 40001 },
              delivery: { fee: 0, total: 40001 },
            },
          }),
        ),
      });
      await toFulfillment();
      expect(
        screen.getByText('חינם בהזמנה הזו (מעל 400 ₪)'),
      ).toBeInTheDocument();
    });

    // covers prominent errors: a focused summary links to every field to fix
    it('marks every missing field and sums them up above the form', async () => {
      renderCheckout({
        ...ready,
        'POST /api/checkout/validate': ok(
          reviewOf({
            contact: { phone: null, address: null, marketingConsent: false },
          }),
        ),
      });
      await toFulfillment();
      fireEvent.click(screen.getByLabelText(/הוספת משלוח עד הבית/));
      fireEvent.click(button('המשך לסיכום'));

      const city = screen.getByLabelText(/^עיר/);
      expect(city).toHaveAttribute('aria-invalid', 'true');
      // covers prominent errors: each message says what to write
      expect(city).toHaveAccessibleDescription('כתבו את העיר למשלוח');
      expect(screen.getByLabelText(/^רחוב/)).toHaveAccessibleDescription(
        'כתבו את שם הרחוב',
      );
      expect(screen.getByLabelText(/^מספר בניין/)).toHaveAccessibleDescription(
        'כתבו מספר בניין',
      );
      expect(
        screen.getByLabelText(/טלפון ליצירת קשר/),
      ).toHaveAccessibleDescription('כתבו מספר טלפון');
      const summary = screen.getByRole('alert', { name: 'יש 4 שדות לתקן' });
      expect(summary).toHaveFocus();
      expect(
        within(summary)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(['עיר', 'רחוב', 'מספר בניין', 'טלפון ליצירת קשר']);
      fireEvent.click(within(summary).getByRole('link', { name: 'עיר' }));
      expect(city).toHaveFocus();
      expect(screen.getByLabelText(/^רחוב/)).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(screen.getByLabelText(/טלפון ליצירת קשר/)).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(
        screen.queryByRole('heading', { name: 'סיכום לפני תשלום' }),
      ).not.toBeInTheDocument();
    });

    it('refuses a phone that is not Israeli', async () => {
      renderCheckout(ready);
      await toFulfillment();
      fireEvent.change(screen.getByLabelText(/טלפון ליצירת קשר/), {
        target: { value: '123' },
      });
      fireEvent.click(button('המשך לסיכום'));
      expect(
        screen.getByLabelText(/טלפון ליצירת קשר/),
      ).toHaveAccessibleDescription('מספר טלפון לא תקין, למשל 050-1234567');
    });
  });

  describe('summary', () => {
    it('shows the method, the phone and the totals with delivery, consent unticked', async () => {
      renderCheckout(ready);
      await toFulfillment();
      fireEvent.click(screen.getByLabelText(/הוספת משלוח עד הבית/));
      fireEvent.click(button('המשך לסיכום'));

      await screen.findByRole('heading', { name: 'סיכום לפני תשלום' });
      expect(screen.getByText('משלוח עד הבית')).toBeInTheDocument();
      expect(screen.getByText('דיזנגוף 120, תל אביב')).toBeInTheDocument();
      expect(screen.getByText('0501234567')).toBeInTheDocument();
      const totals = screen.getByRole('complementary', { name: 'סיכום הזמנה' });
      expect(totals).toHaveTextContent('249.80');
      expect(totals).toHaveTextContent('20.00');
      expect(totals).toHaveTextContent('30.00');
      expect(totals).toHaveTextContent('259.80');
      expect(screen.getByLabelText(/עדכונים ומבצעים/)).not.toBeChecked();
    });

    it('reads delivery as free with pickup, and goes back to change it', async () => {
      renderCheckout(ready);
      await toFulfillment();
      fireEvent.click(button('המשך לסיכום'));
      await screen.findByRole('heading', { name: 'סיכום לפני תשלום' });

      const totals = screen.getByRole('complementary', { name: 'סיכום הזמנה' });
      expect(totals).toHaveTextContent('חינם');
      expect(totals).toHaveTextContent('229.80');

      fireEvent.click(button('שינוי פרטי משלוח'));
      expect(
        screen.getByRole('heading', { name: 'איך תרצו לקבל?' }),
      ).toBeInTheDocument();
    });
  });

  describe('payment', () => {
    it('says the payment is simulated and checks the card format without sending', async () => {
      const api = renderCheckout(ready);
      await toPayment();

      expect(
        screen.getByText('תשלום מדומה — לא יבוצע חיוב אמיתי.'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/מספר כרטיס/)).toHaveAttribute(
        'autocomplete',
        'cc-number',
      );
      expect(screen.getByLabelText(/תוקף/)).toHaveAttribute(
        'autocomplete',
        'cc-exp',
      );
      expect(screen.getByLabelText(/CVV/)).toHaveAttribute(
        'autocomplete',
        'cc-csc',
      );

      fillCard('4242');
      fireEvent.click(payButton());
      expect(screen.getByLabelText(/מספר כרטיס/)).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(screen.getByLabelText(/מספר כרטיס/)).toHaveFocus();
      expect(api.callsTo('POST /api/orders')).toHaveLength(0);
    });

    // covers prominent errors: an empty card field says what to write
    it('asks for each missing card detail by name', async () => {
      renderCheckout(ready);
      await toPayment();
      fireEvent.click(payButton());
      expect(screen.getByLabelText(/מספר כרטיס/)).toHaveAccessibleDescription(
        'כתבו את מספר הכרטיס',
      );
      expect(screen.getByLabelText(/תוקף/)).toHaveAccessibleDescription(
        'כתבו את התוקף',
      );
      expect(screen.getByLabelText(/CVV/)).toHaveAccessibleDescription(
        'כתבו את ה־CVV',
      );
    });

    it('places the order with a key and no card data, then confirms it', async () => {
      let cartReads = 0;
      const api = renderCheckout({
        'GET /api/cart': () => ok(++cartReads === 1 ? cartWith() : emptyCart),
        'POST /api/checkout/validate': ok(reviewOf()),
        'POST /api/orders': { status: 201, body: orderView() },
      });
      await toPayment({ delivery: true });
      expect(payButton()).toHaveTextContent('259.80');
      fillCard();
      fireEvent.click(payButton());

      expect(
        await screen.findByRole('heading', { name: 'ההזמנה התקבלה!' }),
      ).toBeInTheDocument();
      expect(screen.getByText('MX-1042')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'להזמנות שלי' })).toHaveAttribute(
        'href',
        '/orders',
      );
      expect(screen.getByRole('link', { name: 'חזרה לחנות' })).toHaveAttribute(
        'href',
        '/shop',
      );

      const [[, init]] = api.callsTo('POST /api/orders');
      expect(keyOf(init)).toBe('00000000-0000-4000-8000-000000000001');
      expect(api.sent('POST /api/orders')).toEqual([
        {
          method: 'delivery',
          address: {
            city: 'תל אביב',
            street: 'דיזנגוף',
            buildingNumber: '120',
          },
          phone: '0501234567',
          saveAddress: false,
          marketingConsent: false,
          shownTotal: 25980,
        },
      ]);
      expect(String(init?.body)).not.toMatch(/4242|12\/30|"123"/);
      // The cart is read again: it is empty now
      await waitFor(() => expect(cartReads).toBe(2));
    });

    it('locks the button while the order is on its way', async () => {
      let answer: (reply: ApiReply) => void = () => undefined;
      const api = renderCheckout({
        ...ready,
        'POST /api/orders': () =>
          new Promise<ApiReply>((resolve) => {
            answer = resolve;
          }),
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());
      const locked = await screen.findByRole('button', {
        name: 'מעבדים את ההזמנה…',
      });
      expect(locked).toBeDisabled();
      fireEvent.click(locked);
      fireEvent.submit(locked.closest('form') as HTMLFormElement);

      expect(api.callsTo('POST /api/orders')).toHaveLength(1);
      answer({ status: 201, body: orderView({ method: 'pickup' }) });
      expect(
        await screen.findByRole('heading', { name: 'ההזמנה התקבלה!' }),
      ).toBeInTheDocument();
    });

    it('retries an attempt that got no answer with the same key', async () => {
      let tries = 0;
      const api = renderCheckout({
        ...ready,
        'POST /api/orders': () =>
          ++tries === 1 ? { status: 503 } : { status: 200, body: orderView() },
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'התשלום לא הושלם',
      );
      fireEvent.click(payButton());
      await screen.findByRole('heading', { name: 'ההזמנה התקבלה!' });

      const [first, second] = api.callsTo('POST /api/orders');
      expect(keyOf(first[1])).toBe(keyOf(second[1]));
    });

    it('points to my orders when the cart is empty after a payment that got no answer', async () => {
      // covers AC10 (review): the unanswered payment may have placed the order
      let tries = 0;
      let cartReads = 0;
      renderCheckout({
        'GET /api/cart': () => ok(++cartReads === 1 ? cartWith() : emptyCart),
        'POST /api/checkout/validate': ok(reviewOf()),
        'POST /api/orders': () =>
          ++tries === 1
            ? { status: 503 }
            : {
                status: 409,
                body: { statusCode: 409, code: 'CART_EMPTY', message: '' },
              },
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'התשלום לא הושלם',
      );
      fireEvent.click(payButton());

      expect(
        await screen.findByRole('heading', {
          name: 'ייתכן שההזמנה כבר התקבלה',
        }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'להזמנות שלי' })).toHaveAttribute(
        'href',
        '/orders',
      );
      expect(
        screen.queryByRole('heading', { name: 'הסל ריק' }),
      ).not.toBeInTheDocument();
    });

    it('explains a key used with other details, and pays again with a new key', async () => {
      // covers AC7 (review): IDEMPOTENCY_KEY_MISMATCH is a refusal: a new key, a message in Hebrew
      let tries = 0;
      const api = renderCheckout({
        ...ready,
        'POST /api/orders': () =>
          ++tries === 1
            ? {
                status: 422,
                body: {
                  statusCode: 422,
                  code: 'IDEMPOTENCY_KEY_MISMATCH',
                  message: '',
                },
              }
            : { status: 201, body: orderView({ method: 'pickup' }) },
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'ניסיון תשלום קודם נשלח עם פרטים אחרים',
      );
      expect(
        screen.getByRole('heading', { name: 'תשלום' }),
      ).toBeInTheDocument();
      fireEvent.click(payButton());
      await screen.findByRole('heading', { name: 'ההזמנה התקבלה!' });
      const [first, second] = api.callsTo('POST /api/orders');
      expect(keyOf(first[1])).not.toBe(keyOf(second[1]));
    });

    it('goes back to the review with fresh data when the total changed, then tries a new key', async () => {
      let tries = 0;
      const api = renderCheckout({
        ...ready,
        'POST /api/orders': () =>
          ++tries === 1
            ? {
                status: 409,
                body: {
                  statusCode: 409,
                  code: 'TOTAL_CHANGED',
                  message: '',
                  total: { was: 22980, now: 23480 },
                },
              }
            : { status: 201, body: orderView({ method: 'pickup' }) },
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());

      expect(
        await screen.findByRole('heading', { name: 'סקירת ההזמנה' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('234.80');
      await waitFor(() =>
        expect(api.callsTo('POST /api/checkout/validate')).toHaveLength(2),
      );

      await toPayment();
      fillCard();
      fireEvent.click(payButton());
      await screen.findByRole('heading', { name: 'ההזמנה התקבלה!' });

      const [first, second] = api.callsTo('POST /api/orders');
      expect(keyOf(first[1])).not.toBe(keyOf(second[1]));
    });

    it('keeps the failure, the typed details and the consent through the fresh review, checked against the cart last seen', async () => {
      // covers AC10 (review): a 409 used to unmount the flow and validate the re-read cart
      const pricier = cartWith({
        items: [looseCola({ unitPrice: 2740, lineTotal: 5480 })],
        totals: {
          regularTotal: 25480,
          discount: 2000,
          finalTotal: 23480,
          itemCount: 3,
        },
      });
      let cartReads = 0;
      let validations = 0;
      const api = renderCheckout({
        'GET /api/cart': () => ok(++cartReads === 1 ? cartWith() : pricier),
        'POST /api/checkout/validate': () =>
          ok(
            ++validations === 1
              ? reviewOf()
              : reviewOf({
                  cart: pricier,
                  changes: [
                    { id: 'item:11', was: 4980, now: 5480 },
                    { id: 'total', was: 22980, now: 23480 },
                  ],
                }),
          ),
        'POST /api/orders': {
          status: 409,
          body: {
            statusCode: 409,
            code: 'TOTAL_CHANGED',
            message: '',
            total: { was: 25980, now: 26480 },
          },
        },
      });
      await toFulfillment();
      fireEvent.click(screen.getByLabelText(/הוספת משלוח עד הבית/));
      fireEvent.change(screen.getByLabelText(/^עיר/), {
        target: { value: 'חיפה' },
      });
      fireEvent.click(button('המשך לסיכום'));
      await screen.findByRole('heading', { name: 'סיכום לפני תשלום' });
      fireEvent.click(screen.getByLabelText(/עדכונים ומבצעים/));
      fireEvent.click(button('המשך לתשלום'));
      await screen.findByRole('heading', { name: 'תשלום' });
      fillCard();
      fireEvent.click(payButton());

      // The second review has answered and is on screen
      const changes = await screen.findByRole('list', { name: 'מה השתנה' });
      expect(changes).toHaveTextContent('54.80');
      expect(validations).toBe(2);
      // Compared with what the customer saw, not with the cart read again
      const [first, second] = api.sent('POST /api/checkout/validate');
      expect(second).toEqual(first);

      expect(
        screen.getByRole('heading', { name: 'סקירת ההזמנה' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('264.80');
      fireEvent.click(button('המשך למשלוח'));
      expect(screen.getByLabelText(/הוספת משלוח עד הבית/)).toBeChecked();
      expect(screen.getByLabelText(/^עיר/)).toHaveValue('חיפה');
      fireEvent.click(button('המשך לסיכום'));
      await screen.findByRole('heading', { name: 'סיכום לפני תשלום' });
      expect(screen.getByLabelText(/עדכונים ומבצעים/)).toBeChecked();
    });

    it('checks a second refresh against the cart the first refresh showed', async () => {
      const pricier = cartWith({
        items: [looseCola({ unitPrice: 2740, lineTotal: 5480 })],
        totals: {
          regularTotal: 25480,
          discount: 2000,
          finalTotal: 23480,
          itemCount: 3,
        },
      });
      let validations = 0;
      const api = renderCheckout({
        'GET /api/cart': ok(cartWith()),
        'POST /api/checkout/validate': () =>
          ok(++validations === 1 ? reviewOf() : reviewOf({ cart: pricier })),
        'POST /api/orders': {
          status: 409,
          body: { statusCode: 409, code: 'STOCK_CHANGED', message: '' },
        },
      });
      for (let round = 1; round <= 2; round++) {
        await toPayment();
        fillCard();
        fireEvent.click(payButton());
        await screen.findByRole('heading', { name: 'סקירת ההזמנה' });
        await waitFor(() => expect(validations).toBe(round + 1));
        await screen.findByRole('alert');
      }
      const sent = api.sent('POST /api/checkout/validate');
      expect(sent[1]).toEqual(sent[0]);
      expect(sent[2]).toEqual({
        shownTotal: 23480,
        shownLines: [
          { id: 'box:21', price: 18000 },
          { id: 'item:11', price: 5480 },
        ],
      });
    });

    it.each([
      ['STOCK_CHANGED', 'אזל'],
      ['CART_CHANGED', 'השתנה'],
      ['CART_EMPTY', 'ריק'],
    ])('explains a %s refusal on the review', async (code, words) => {
      renderCheckout({
        ...ready,
        'POST /api/orders': {
          status: 409,
          body: { statusCode: 409, code, message: '' },
        },
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());

      expect(
        await screen.findByRole('heading', { name: 'סקירת ההזמנה' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(words);
    });

    // covers prominent errors: the failure says what happened and what to do, and takes focus
    it('tells a refusal that returns to the review that nothing was charged, and focuses it', async () => {
      renderCheckout({
        ...ready,
        'POST /api/orders': {
          status: 409,
          body: { statusCode: 409, code: 'STOCK_CHANGED', message: '' },
        },
      });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());

      const alert = await screen.findByRole('alert', {
        name: 'משהו בסל אזל בזמן התשלום',
      });
      expect(alert).toHaveTextContent(
        'לא חויבתם. החזרנו אתכם לסקירה עם מה שהשתנה.',
      );
      expect(alert).toHaveFocus();
    });

    it('focuses a payment that got no answer, on the payment step', async () => {
      renderCheckout({ ...ready, 'POST /api/orders': { status: 503 } });
      await toPayment();
      fillCard();
      fireEvent.click(payButton());

      const alert = await screen.findByRole('alert', {
        name: 'התשלום לא הושלם',
      });
      expect(alert).toHaveTextContent('לא הצלחנו לקבל תשובה. אפשר לנסות שוב.');
      expect(alert).toHaveFocus();
    });
  });
});
