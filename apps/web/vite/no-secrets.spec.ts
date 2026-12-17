import { describe, expect, it, vi } from 'vitest';
import { containsSecret, noSecretsInBundle } from './no-secrets';

const KEY = `AIza${'x'.repeat(35)}`;

describe('no secrets in the web bundle (S28)', () => {
  it('finds a Google API key or a given secret, not ordinary text', () => {
    expect(containsSecret(`const k="${KEY}"`, [])).toBe(true);
    expect(
      containsSecret('const k="my-gemini-secret"', ['my-gemini-secret']),
    ).toBe(true);
    expect(containsSecret('AIza is a prefix; "ערב משחקים"', [''])).toBe(false);
  });

  function build(code: string, secrets: string[] = []) {
    const error = vi.fn();
    const plugin = noSecretsInBundle(secrets);
    const generate = plugin.generateBundle as (
      this: { error: typeof error },
      options: unknown,
      bundle: Record<string, unknown>,
    ) => void;
    generate.call(
      { error },
      {},
      {
        'assets/index.js': { type: 'chunk', code },
        'assets/index.css': { type: 'asset', source: 'body{}' },
      },
    );
    return error;
  }

  it('fails the build, naming the file and never the key', () => {
    const error = build(`fetch("x?key=${KEY}")`);
    expect(error).toHaveBeenCalledWith(
      'assets/index.js contains a Google API key or a server secret; keep it on the server',
    );
    expect(String(error.mock.calls[0][0])).not.toContain(KEY);
  });

  it('passes a clean bundle', () => {
    expect(
      build('console.log("MIXBOX")', ['server-only-secret']),
    ).not.toHaveBeenCalled();
  });

  it('runs on build only', () => {
    expect(noSecretsInBundle().apply).toBe('build');
  });
});
