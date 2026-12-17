import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  deleteJson,
  getJson,
  hasStatus,
  patchJson,
  postJson,
  putJson,
  shouldRetry,
  withQuery,
} from './api-client';

describe('getJson', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('calls the API with cookies and the abort signal', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ok: 1 }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { signal } = new AbortController();

    await expect(getJson('/health', { signal })).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ credentials: 'include', signal }),
    );
  });

  it('throws an ApiError carrying the status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );
    const error = await getJson('/health').catch((e: unknown) => e);
    expect(hasStatus(error, 503)).toBe(true);
  });
});

describe('shouldRetry', () => {
  it('retries network and server errors twice', () => {
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetry(1, new ApiError(503))).toBe(true);
    expect(shouldRetry(2, new ApiError(503))).toBe(false);
  });

  it('never retries a 4xx answer', () => {
    expect(shouldRetry(0, new ApiError(404))).toBe(false);
  });
});

describe('withQuery', () => {
  it('writes nested values in brackets', () => {
    expect(
      withQuery('/products', {
        filters: { category: 'snacks', subcategory: undefined },
        pagination: { limit: 100 },
      }),
    ).toBe('/products?filters[category]=snacks&pagination[limit]=100');
  });

  it('adds only the defined values', () => {
    expect(
      withQuery('/products', {
        category: 'snacks',
        subcategory: undefined,
        limit: 100,
      }),
    ).toBe('/products?category=snacks&limit=100');
  });

  it('leaves the path alone without values', () => {
    expect(withQuery('/products', { category: undefined })).toBe('/products');
  });
});

// covers persistent-cart AC9, T12: the cart's writes go through the same client
describe('patchJson, putJson and deleteJson', () => {
  afterEach(() => vi.unstubAllGlobals());

  const answer = (status: number, body?: unknown) =>
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: () =>
        body === undefined
          ? Promise.reject(new SyntaxError('no body'))
          : Promise.resolve(body),
    });

  it.each([
    ['PATCH', patchJson],
    ['PUT', putJson],
  ] as const)(
    '%s sends JSON with cookies and reads the answer',
    async (method, send) => {
      const fetchMock = answer(200, { boxes: [] });
      vi.stubGlobal('fetch', fetchMock);

      await expect(send('/cart/items/4', { quantity: 2 })).resolves.toEqual({
        boxes: [],
      });
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('/api/cart/items/4');
      expect(init).toMatchObject({
        method,
        credentials: 'include',
        body: '{"quantity":2}',
      });
      expect(new Headers(init.headers).get('Content-Type')).toBe(
        'application/json',
      );
    },
  );

  // covers checkout-order-history AC4, AC10, T7: one Idempotency-Key per payment attempt
  it('POST sends the extra headers it is given beside the JSON type', async () => {
    const fetchMock = answer(201, { orderNumber: 'MX-1001' });
    vi.stubGlobal('fetch', fetchMock);

    await postJson(
      '/orders',
      { method: 'pickup' },
      {
        headers: { 'Idempotency-Key': 'key-1' },
      },
    );
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('Idempotency-Key')).toBe('key-1');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('DELETE sends no body and reads the answer', async () => {
    const fetchMock = answer(200, { items: [] });
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteJson('/cart/boxes/7')).resolves.toEqual({ items: [] });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/cart/boxes/7');
    expect(init).toMatchObject({ method: 'DELETE', credentials: 'include' });
    expect(init.body).toBeUndefined();
  });
});

describe('ApiError', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the error body's code and fields, so a caller can read `available`", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: () =>
          Promise.resolve({
            statusCode: 409,
            code: 'STOCK_EXCEEDED',
            message: 'Only 2 more',
            variantId: 3,
            available: 2,
          }),
      }),
    );

    const error = await patchJson('/cart/items/4', { quantity: 9 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'STOCK_EXCEEDED',
      body: { available: 2, variantId: 3 },
    });
  });

  it('has no body when the answer had none', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: () => Promise.reject(new SyntaxError('no body')),
      }),
    );
    const error = await deleteJson('/cart/items/4').catch((e: unknown) => e);
    expect(error).toMatchObject({
      status: 503,
      code: undefined,
      body: undefined,
    });
  });
});
