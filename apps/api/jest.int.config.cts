/**
 * Integration tests: `*.int.spec.ts` against a real Postgres (see
 * src/testing/test-database.ts). Run with `nx run api:test-int`; the unit
 * run (`nx test api`) leaves them out and needs no database.
 */
const unit = require('./jest.config.cts');

module.exports = {
  ...unit,
  displayName: 'api-int',
  testMatch: ['<rootDir>/src/**/*.int.spec.ts'],
  testPathIgnorePatterns: ['/node_modules/'],
};
