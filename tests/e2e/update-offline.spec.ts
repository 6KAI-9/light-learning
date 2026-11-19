// APP-3 (row 34), P7: "deploy, then go offline". A new build is deployed while the phone has no network:
// the installed version keeps working and nothing is offered. Back online, the new version is announced
// but never replaces the running one until the student agrees; accepting it switches to the new build and
// keeps the student's profile. The host here serves two real builds, labelled in index.html.
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { type Host, makeBuild, startHost } from './support/deploy';
import { DISTRICT, PIN_A, createProfile, unlock } from './support/flow';

/** Undoes networkOff: the browser's offline mode and the page's emulated conditions. */
async function networkOn(context: BrowserContext, page: Page): Promise<void> {
  await context.setOffline(false);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
}

const build = (page: Page) => page.locator('meta[name="ll-test-build"]').getAttribute('content');

let host: Host;
let second: string;
test.beforeAll(async () => {
  const first = makeBuild('one');
  second = makeBuild('two');
  host = await startHost(4190, first);
});
test.afterAll(async () => {
  await host.stop();
});

test('[row 34] a deploy made while the phone is offline changes nothing; online, the update waits for the student', async ({ context, page, pageErrors }) => {
  await page.goto(`${host.url}/`);
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await waitForOfflineShell(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await createProfile(page, 'Asha', PIN_A);
  expect(await build(page)).toBe('one');
  await expect(page.getByTestId('update-prompt')).toHaveCount(0);

  // The phone loses its network, then a new build goes live.
  await networkOff(context, page);
  host.deploy(second);
  await page.goto(`${host.url}/`);
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
  expect(await build(page)).toBe('one');
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('update-prompt')).toHaveCount(0);
  await unlock(page, 'Asha', PIN_A);

  // Connection back. The next load finds the new build, and only offers it.
  await networkOn(context, page);
  await page.goto(`${host.url}/`);
  await expect(page.getByTestId('update-prompt')).toBeVisible({ timeout: 30_000 });
  // The old version is still the one running, and still works, until the student says yes.
  expect(await build(page)).toBe('one');
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await build(page)).toBe('one');
  await unlock(page, 'Asha', PIN_A);
  await expect(page.getByTestId('update-prompt')).toBeVisible();

  // Agreeing switches to the new build, and the profile is still there.
  await page.getByTestId('update-accept').click();
  await expect.poll(() => build(page), { timeout: 30_000 }).toBe('two');
  await expect(page.getByTestId('update-prompt')).toHaveCount(0);
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
  await unlock(page, 'Asha', PIN_A);
  expect(pageErrors).toEqual([]);
});

test('[row 34] the new build is not used on a reload either, until it is accepted', async ({ page }) => {
  const fresh = makeBuild('three');
  const next = makeBuild('four');
  const other = await startHost(4191, fresh);
  try {
    await page.goto(`${other.url}/`);
    await page.getByTestId('language-en').click();
    await page.getByTestId(`region-${DISTRICT}`).click();
    await waitForOfflineShell(page);
    other.deploy(next);
    await page.reload();
    await expect(page.getByTestId('update-prompt')).toBeVisible({ timeout: 30_000 });
    for (let reload = 0; reload < 3; reload += 1) {
      await page.reload();
      expect(await build(page)).toBe('three');
    }
  } finally {
    await other.stop();
  }
});
