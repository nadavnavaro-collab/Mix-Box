/**
 * Loads a package with Node's own `require`, outside Jest's module registry.
 *
 * Jest runs the specs through its CommonJS runtime, which can't load an
 * ESM-only package such as `jose` 6; Node itself (22.12+) can `require()`
 * ESM. A spec that reaches `jose`, directly or through the auth module, maps
 * it here:
 *
 *   jest.mock('jose', () =>
 *     jest.requireActual('../testing/native-module').requireNative('jose'),
 *   );
 *
 * The app itself needs nothing: webpack and Node load `jose` as they are.
 */
export function requireNative(id: string): unknown {
  return process.getBuiltinModule('node:module').createRequire(__filename)(id);
}
