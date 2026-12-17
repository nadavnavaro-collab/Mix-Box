import type { Plugin } from 'vite';

/** The classic shape of a Google API key; newer keys are caught by their value. */
export const GOOGLE_API_KEY = /AIza[0-9A-Za-z_-]{35}/;

/** True when the text holds a Google API key or one of the given secrets. */
export function containsSecret(text: string, secrets: string[]): boolean {
  return (
    GOOGLE_API_KEY.test(text) ||
    secrets.some((secret) => secret.length > 0 && text.includes(secret))
  );
}

/**
 * Fails the web build when a server secret ends up in the bundle — a
 * `VITE_` variable or a copied constant would ship the key to every browser.
 * Runs inside `web:build`, so CI checks it with no extra step. The message
 * names the file, never the key.
 */
export function noSecretsInBundle(
  secrets: string[] = [process.env['GEMINI_API_KEY'] ?? ''],
): Plugin {
  return {
    name: 'no-secrets-in-bundle',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const [file, output] of Object.entries(bundle)) {
        const text =
          output.type === 'chunk'
            ? output.code
            : typeof output.source === 'string'
              ? output.source
              : new TextDecoder().decode(output.source);
        if (containsSecret(text, secrets)) {
          this.error(
            `${file} contains a Google API key or a server secret; keep it on the server`,
          );
        }
      }
    },
  };
}
