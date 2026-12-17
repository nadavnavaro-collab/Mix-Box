module.exports = {
  displayName: 'api',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../../coverage/apps/api',
  // Integration tests need Postgres: `nx run api:test-int` (jest.int.config.cts)
  testPathIgnorePatterns: ['/node_modules/', '\\.int\\.spec\\.ts$'],
};
