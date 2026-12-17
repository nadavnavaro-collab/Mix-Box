import { describe, expect, it } from 'vitest';
import { formatPrice } from './format-price';

describe('formatPrice', () => {
  it('formats agorot as shekels', () => {
    expect(formatPrice(1290)).toContain('12.90');
    expect(formatPrice(1290)).toContain('₪');
    expect(formatPrice(18900)).toContain('189.00');
  });
});
