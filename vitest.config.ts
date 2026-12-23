import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    mainFields: ['main', 'module', 'exports'],
  },
  test: {
    globals: true,
    mockReset: false,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    silent: process.env.CI === 'true',
    testTimeout: 100000,
    coverage: {
      all: true,
      provider: 'v8',
      reporter: ['text', 'json-summary'],
    },
  },
});
