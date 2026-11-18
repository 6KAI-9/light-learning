// End-to-end tests (ROADMAP §14.1). Lead-owned shared file.
// - Always against the PRODUCTION build served by `vite preview`, never the dev
//   server: the service worker doesn't behave the same in dev mode.
// - Phone-sized screen. CPU throttling (4x) and network-off are applied per test
//   by the fixtures in tests/e2e (reviewer-owned), because they need a CDP session.
// - Offline is proven two ways (browser offline AND stopping the preview server);
//   tests that stop the server start their own preview instance on another port.
// - No retries: a test that only passes on retry is a failing test.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  reporter: [
    ['list'],
    ['json', { outputFile: 'metrics/.raw/playwright.json' }],
  ],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'phone',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    // Only e2e serves the fixture packs at /packs/; production builds never set this.
    env: { LL_PACK_DIR: 'tests/fixtures/packs' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
