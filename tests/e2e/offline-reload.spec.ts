// APP-1, row 1, P0 half: once the app shell is saved, the app opens with no network.
// ROADMAP §14.1 requires two proofs, because the browser's offline switch doesn't always cover
// service worker traffic, while a stopped server can't be faked. Each proof has a control: a
// browser that never saved the app must fail to load it under the same conditions.
import { CPU_SLOWDOWN, expect, networkOff, slowCpu, startPreview, test, waitForOfflineShell } from './support/harness';
import type { Browser, Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const COLD_OPEN_LIMIT_MS = 3_000;
const STOPPED_SERVER_PORT = 4174;

async function expectShellWorks(page: Page): Promise<void> {
  await expect(page.getByTestId('app-shell')).toBeVisible();
  await expect(page.getByTestId('shell-status')).toHaveAttribute('data-state', 'ready');
}

async function expectCannotLoad(browser: Browser, url: string, offline: boolean): Promise<void> {
  const context = await browser.newContext({ offline });
  const page = await context.newPage();
  await expect(page.goto(url)).rejects.toThrow(/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_REFUSED/);
  await context.close();
}

test('[row 1] the saved app reloads and opens other pages in browser offline mode', async ({
  browser,
  context,
  page,
  baseURL,
  pageErrors,
}) => {
  await page.goto('/');
  await waitForOfflineShell(page);

  await networkOff(context, page);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await expectCannotLoad(browser, baseURL ?? '', true);

  const response = await page.reload();
  expect(response?.fromServiceWorker()).toBe(true);
  await expectShellWorks(page);

  await page.goto('/device-check');
  await expect(page.getByTestId('device-check')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('[row 1] the saved app reloads and opens other pages with the preview server stopped', async ({
  browser,
  page,
  pageErrors,
}) => {
  const server = await startPreview(STOPPED_SERVER_PORT);
  try {
    await page.goto(`${server.url}/`);
    await waitForOfflineShell(page);

    await server.stop();
    await expectCannotLoad(browser, `${server.url}/`, false);

    await page.reload();
    await expectShellWorks(page);

    await page.goto(`${server.url}/device-check`);
    await expect(page.getByTestId('device-check')).toBeVisible();
    expect(pageErrors).toEqual([]);
  } finally {
    await server.stop();
  }
});

test(`[row 1] a cold open with no network shows the app in under ${COLD_OPEN_LIMIT_MS} ms on a slowed CPU`, async ({
  context,
  page,
  browserName,
}) => {
  await page.goto('/');
  await waitForOfflineShell(page);
  await networkOff(context, page);
  await page.close();

  const reopened = await context.newPage();
  await slowCpu(context, reopened);
  const started = Date.now();
  await reopened.goto('/');
  await expect(reopened.getByTestId('app-shell')).toBeVisible();
  const elapsed = Date.now() - started;
  // Kept for metrics/perf.json (the lead's script merges it). Written whether or not the assertion passes.
  const size = reopened.viewportSize();
  const raw = path.join(process.cwd(), 'metrics', '.raw');
  mkdirSync(raw, { recursive: true });
  writeFileSync(
    path.join(raw, 'cold-open.json'),
    `${JSON.stringify(
      {
        cold_open_ms: Math.round(elapsed),
        limit_ms: COLD_OPEN_LIMIT_MS,
        cpu_slowdown: CPU_SLOWDOWN,
        browser: browserName,
        viewport: size ? `${size.width}x${size.height}` : 'unknown',
        network: 'offline',
      },
      null,
      2,
    )}\n`,
  );
  expect(elapsed).toBeLessThan(COLD_OPEN_LIMIT_MS);
});
