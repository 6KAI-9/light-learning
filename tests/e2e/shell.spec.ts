// Row 44, UI-4: the app shell. Header controls, the student nav (5 tabs at most), the teacher nav, the footer
// status and the offline chip, all found by role and accessible name. Phase A shows only tabs whose screens exist,
// so these tests assert "at most 5" and that every entry opens a real screen, not a fixed list of names.
import type { Locator, Page } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { type ApiServer, TEACHER, bridgeApi, startApi } from './support/api';
import { PIN_A, setUpAsha, unlock } from './support/flow';
import { NAME, banner } from './support/v3';

/** Every navigation landmark outside the footer: the main (tab) navigation of the current view. */
function mainNav(page: Page): Locator {
  return page.locator('nav:not(footer nav):not([role="contentinfo"] nav), [role="navigation"]:not(footer [role="navigation"])').first();
}

const NAV_ENTRY = 'a[href], [role="link"], [role="tab"], button';

async function entries(nav: Locator): Promise<string[]> {
  return nav.locator(NAV_ENTRY).evaluateAll((nodes) =>
    nodes
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.height > 0;
      })
      .map((el) => ((el.getAttribute('aria-label') ?? el.textContent ?? '').trim())),
  );
}

async function expectRealScreen(page: Page, label: string, pageErrors: string[]): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 }).first(), `${label}: opens a screen with a heading`).toBeVisible();
  await expect(page.locator('body'), `${label}: not an error or empty screen`).not.toContainText(/not found|404|something went wrong|could not load its content/i);
  expect(pageErrors, `${label}: no uncaught errors`).toEqual([]);
}

test.describe('header and footer', () => {
  test('[row 44] the header has the logo link, language, bell with an unread count, theme and accessibility controls', async ({ page }) => {
    await page.goto('/');
    const header = banner(page);
    await expect(header.getByRole('link', { name: NAME.home })).toBeVisible();
    await expect(header.getByRole('button', { name: NAME.language }).or(header.getByRole('combobox', { name: NAME.language })).first()).toBeVisible();
    const bell = header.getByRole('button', { name: NAME.bell }).or(header.getByRole('link', { name: NAME.bell })).first();
    await expect(bell).toBeVisible();
    const bellName = (await bell.getAttribute('aria-label')) ?? (await bell.innerText());
    expect(bellName, 'the bell must say how many are unread').toMatch(/\d|unread/i);
    await expect(header.getByRole('button', { name: NAME.theme }).or(header.getByRole('switch', { name: NAME.theme })).first()).toBeVisible();
    await expect(header.getByRole('button', { name: NAME.a11y }).first()).toBeVisible();
    // Nobody is logged in: no avatar button for a profile.
    await expect(header.getByRole('button', { name: NAME.avatar })).toHaveCount(0);
  });

  test('[row 44] the footer says Ready offline once the app is saved, or the download count while it saves', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    await expect(footer).toContainText(/ready offline|downloading\s*\d+\s*\/\s*\d+/i);
    await waitForOfflineShell(page);
    await expect(footer).toContainText(NAME.readyOffline, { timeout: 30_000 });
    await expect(footer.getByRole('link', { name: /privacy/i }).first()).toBeVisible();
  });

  test('[row 44] with the network off the offline chip appears, and it is not shown while online', async ({ context, page }) => {
    await page.goto('/');
    await expect(banner(page)).toBeVisible();
    await expect(page.getByText(NAME.offlineChip)).toHaveCount(0);
    await waitForOfflineShell(page);
    await networkOff(context, page);
    await expect(page.getByText(NAME.offlineChip).first()).toBeVisible();
    // The chip is part of the header, where a student looks first.
    await expect(banner(page).getByText(NAME.offlineChip).first()).toBeVisible();
  });
});

test.describe('student shell', () => {
  test('[row 44] after unlocking a profile the avatar shows, and the student nav has at most 5 entries that each open a real screen', async ({ page, pageErrors }) => {
    await setUpAsha(page);
    await page.goto('/');
    await unlock(page, 'Asha', PIN_A);
    await expect(banner(page).getByRole('button', { name: NAME.avatar }).or(banner(page).getByRole('link', { name: NAME.avatar })).first()).toBeVisible();

    await expect(mainNav(page)).toBeVisible();
    const names = await entries(mainNav(page));
    expect(names.length, `student nav entries: ${names.join(', ')}`).toBeGreaterThanOrEqual(1);
    expect(names.length, `student nav entries: ${names.join(', ')}`).toBeLessThanOrEqual(5);
    expect(names.every(Boolean), 'every nav entry has a name').toBe(true);

    for (const name of names) {
      await page.goto('/');
      await unlock(page, 'Asha', PIN_A);
      const entry = mainNav(page).getByRole('link', { name }).or(mainNav(page).getByRole('tab', { name })).or(mainNav(page).getByRole('button', { name })).first();
      await entry.click();
      await expectRealScreen(page, `student nav "${name}"`, pageErrors);
    }
  });
});

test.describe('teacher shell', () => {
  let api: ApiServer;
  test.beforeAll(async () => {
    api = await startApi(8124);
  });
  test.afterAll(async () => {
    await api.stop();
  });

  test('[row 44] the teacher view has a navigation landmark of at most 5 entries that each open a real screen', async ({ context, page, pageErrors }) => {
    await bridgeApi(context, api);
    await page.goto('/teacher');
    await page.getByLabel(/user ?name|email/i).fill(TEACHER.username);
    await page.getByLabel(/password/i).fill(TEACHER.password);
    await page.getByRole('button', { name: /sign in|log in/i }).click();
    await expect(mainNav(page)).toBeVisible({ timeout: 20_000 });
    const names = await entries(mainNav(page));
    expect(names.length, `teacher nav entries: ${names.join(', ')}`).toBeGreaterThanOrEqual(1);
    expect(names.length, `teacher nav entries: ${names.join(', ')}`).toBeLessThanOrEqual(5);
    for (const name of names) {
      const entry = mainNav(page).getByRole('link', { name }).or(mainNav(page).getByRole('tab', { name })).or(mainNav(page).getByRole('button', { name })).first();
      await entry.click();
      await expectRealScreen(page, `teacher nav "${name}"`, pageErrors);
      await expect(mainNav(page), 'the teacher nav stays on screen').toBeVisible();
    }
    await expect(banner(page)).toBeVisible();
  });
});
