// Unit, acceptance, data and tooling tests (ADR-0013). Lead-owned shared file.
// End-to-end tests live in tests/e2e and run under Playwright, not here.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    include: [
      'app/**/*.test.{ts,tsx}',
      'tests/acceptance/**/*.test.{ts,tsx}',
      'tests/data/**/*.test.{ts,tsx}',
      'tests/tooling/**/*.test.{ts,mjs}',
    ],
    exclude: ['node_modules/**', 'dist/**', 'tests/e2e/**'],
    environment: 'node',
    // A test that hangs is a failure, not a wait (ROADMAP §1: exit 0 or it failed).
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['app/core/**/*.{ts,tsx}'],
      exclude: ['app/core/**/*.test.{ts,tsx}'],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
    },
  },
});
