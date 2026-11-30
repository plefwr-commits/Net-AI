// Two kinds of tests:
// - logic: pure TypeScript (core rules, Edge Function helpers, SQL in PGlite,
//   copy and token guards). Runs in Node.
// - ui: React Native screens and device glue, using jest-expo.
const moduleNameMapper = {
  '^@core/(.*)$': '<rootDir>/supabase/functions/_shared/core/$1',
  '^@/(.*)$': '<rootDir>/src/$1',
};

module.exports = {
  projects: [
    {
      displayName: 'logic',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/{core,edge,db,guards,app,scripts}/**/*.test.ts'],
      transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
      moduleNameMapper,
    },
    {
      displayName: 'ui',
      preset: 'jest-expo/ios',
      testMatch: ['<rootDir>/tests/ui/**/*.test.tsx'],
      setupFiles: ['<rootDir>/tests/ui/setup.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/ui/afterEnv.ts'],
      moduleNameMapper,
    },
  ],
};
