// Two kinds of tests:
// - logic: pure TypeScript (core rules, Edge Function helpers, SQL in PGlite,
//   copy and token guards). Runs in Node.
// - app: React Native screens and device glue, using jest-expo (added as the
//   screens are built).
const moduleNameMapper = {
  '^@core/(.*)$': '<rootDir>/supabase/functions/_shared/core/$1',
  '^@/(.*)$': '<rootDir>/src/$1',
};

module.exports = {
  projects: [
    {
      displayName: 'logic',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/{core,edge,db,guards}/**/*.test.ts'],
      transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
      moduleNameMapper,
    },
  ],
};
