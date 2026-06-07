import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // Browser JS files are loaded as plain scripts in jsdom tests;
      // only the Worker (ES module) can be instrumented by v8 coverage.
      include: ['worker/src/**/*.js'],
    },
  },
})
