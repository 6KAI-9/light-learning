// DEM-3 (row 28): errors go to a local log. A start-up failure (here a full phone) must be written to it,
// with only the time, the place and a short message: no ID, answer or name. RED against the current app:
// the boot failure is shown to the student but never recorded (app/screens/App.tsx catch block).
import { expect, test } from './support/harness';

const errorLog = (page: import('@playwright/test').Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ll-error-log') ?? '[]') as { at: string; where: string; message: string }[]);

test('[row 28] a failure is written to the local log without any ID or answer', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Cache.prototype.put;
    Cache.prototype.put = function full(this: Cache, request: RequestInfo | URL, response: Response) {
      const url = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
      if (url.includes('/packs/index.json')) return Promise.reject(new DOMException('The quota has been exceeded.', 'QuotaExceededError'));
      return real.call(this, request, response);
    };
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  const log = await errorLog(page);
  expect(log.length).toBeGreaterThan(0);
  for (const entry of log) {
    expect(Object.keys(entry).sort()).toEqual(['at', 'message', 'where']);
    expect(entry.message).toContain('Quota');
  }
});
