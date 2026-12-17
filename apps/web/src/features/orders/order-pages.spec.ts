import { describe, expect, it } from 'vitest';
import { formatOrderDate, pageCount, pageFromParam } from './order-pages';

// covers checkout-order-history AC11, T8

describe('formatOrderDate', () => {
  it('writes the day in Hebrew, in Israel time', () => {
    expect(formatOrderDate('2026-12-07T10:30:00.000Z')).toBe('7 בדצמבר 2026');
    // 23:30 UTC is already the next day in Tel Aviv
    expect(formatOrderDate('2026-12-07T23:30:00.000Z')).toBe('8 בדצמבר 2026');
  });
});

describe('pageCount', () => {
  it('counts the pages, at least one', () => {
    expect(pageCount({ page: 1, limit: 10, total: 0 })).toBe(1);
    expect(pageCount({ page: 1, limit: 10, total: 10 })).toBe(1);
    expect(pageCount({ page: 1, limit: 10, total: 11 })).toBe(2);
  });
});

describe('pageFromParam', () => {
  it('reads a page number, and the first page for anything else', () => {
    expect(pageFromParam('3')).toBe(3);
    expect(pageFromParam(undefined)).toBe(1);
    expect(pageFromParam('0')).toBe(1);
    expect(pageFromParam('2.5')).toBe(1);
    expect(pageFromParam('abc')).toBe(1);
  });
});
