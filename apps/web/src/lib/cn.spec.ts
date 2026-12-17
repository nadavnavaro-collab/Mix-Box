import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
  it('drops falsy values', () => {
    expect(cn('a', false, undefined, 'b')).toBe('a b');
  });

  it("lets the caller's class win over the variant's", () => {
    expect(cn('px-4 bg-brand', 'px-6')).toBe('bg-brand px-6');
  });

  it('knows the size tokens are sizes, not colours', () => {
    expect(cn('text-body text-ink', 'text-lead')).toBe('text-ink text-lead');
  });

  it('knows the radius and shadow tokens', () => {
    expect(cn('rounded-card shadow-card', 'rounded-xl shadow-none')).toBe(
      'rounded-xl shadow-none',
    );
  });
});
