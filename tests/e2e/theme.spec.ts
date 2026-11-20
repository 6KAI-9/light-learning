// Row 40, UI-1 (ADR-0035 (1), ADR-0037): the first visit is light, the toggle changes every screen
// without a reload, nothing flashes on first paint, and the choice survives a restart with no network, proved
// both ways (browser offline, and a preview server that is really stopped).
// Finders are by role and name (support/v3.ts). The theme is read from <html data-theme> (the ADR-0035 contract)
// and checked against what the student sees: the computed page background must really change.
import type { Page } from '@playwright/test';
import { expect, startPreview, test } from './support/harness';
import { bodyBackground, goOffline, STUDENT_SCREENS, theme, themeToggle } from './support/v3';

const STOPPED_SERVER_PORT = 4175;

/** Records, from the first moment of the page, every value <html data-theme> takes and its value at DOMContentLoaded. */
async function watchTheme(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __themeSeen: (string | null)[]; __themeAtDcl: string | null };
    w.__themeSeen = [];
    w.__themeAtDcl = 'not reached';
    // document.documentElement does not exist yet when an init script runs, so watch the document itself.
    const note = () => {
      const value = document.documentElement ? document.documentElement.getAttribute('data-theme') : null;
      if (document.documentElement && w.__themeSeen[w.__themeSeen.length - 1] !== value) w.__themeSeen.push(value);
    };
    new MutationObserver(note).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('DOMContentLoaded', () => {
      note();
      w.__themeAtDcl = document.documentElement.getAttribute('data-theme');
    });
  });
}
const themesSeen = (page: Page) => page.evaluate(() => (window as unknown as { __themeSeen: (string | null)[] }).__themeSeen);
const themeAtDcl = (page: Page) => page.evaluate(() => (window as unknown as { __themeAtDcl: string | null }).__themeAtDcl);

// ADR-0037 (Kaustav's ruling) replaces "the default follows prefers-color-scheme": every first-time visitor
// gets the light theme whatever the device setting; the toggle stays, and a saved choice wins on later visits.
for (const device of ['light', 'dark'] as const) {
  test.describe(`device prefers ${device}`, () => {
    test.use({ colorScheme: device });

    test(`[row 40] first visit with no saved choice is light whatever the device prefers (${device}), and never flashes dark`, async ({ page }) => {
      await watchTheme(page);
      await page.goto('/');
      await expect(themeToggle(page)).toBeVisible();
      expect(await themeAtDcl(page), 'data-theme must already be light when DOM content loads (no flash)').toBe('light');
      expect(await themesSeen(page), 'the theme attribute must never hold dark on a first visit').not.toContain('dark');
      expect(await theme(page)).toBe('light');
    });
  });
}

test.describe('a dark device, saved choice', () => {
  test.use({ colorScheme: 'dark' });

  test('[row 40] on a dark device, choosing dark is kept on reload with the network off, set before first paint', async ({ context, page }) => {
    await watchTheme(page);
    await page.goto('/');
    expect(await theme(page)).toBe('light');
    await themeToggle(page).click();
    await expect.poll(() => theme(page)).toBe('dark');
    await goOffline(context, page);
    await page.reload();
    await expect(themeToggle(page)).toBeVisible();
    expect(await theme(page)).toBe('dark');
    expect(await themeAtDcl(page), 'a saved dark choice is applied by DOMContentLoaded').toBe('dark');
    expect(await themesSeen(page), 'a saved dark choice never paints light first').not.toContain('light');
  });
});

test.describe('the toggle', () => {
  test.use({ colorScheme: 'light' });

  test('[row 40] on every screen the toggle flips the theme and the page background, and no screen reloads', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 1));
    let lastLightBackground = '';
    for (const screen of STUDENT_SCREENS.slice(0, 8)) {
      await screen.reach(page);
      if (screen.name === 'landing') await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 1));
      // A reload would drop the marker; the screens before "home" are reached by taps only.
      const startedLight = await theme(page);
      const before = await bodyBackground(page);
      await themeToggle(page).click();
      await expect.poll(() => theme(page), { message: `${screen.name}: data-theme after toggle` }).not.toBe(startedLight);
      const after = await bodyBackground(page);
      expect(after, `${screen.name}: the page background must change with the theme`).not.toBe(before);
      await themeToggle(page).click();
      await expect.poll(() => theme(page), { message: `${screen.name}: data-theme after toggling back` }).toBe(startedLight);
      expect(await bodyBackground(page)).toBe(before);
      lastLightBackground = before;
    }
    expect(lastLightBackground).not.toBe('');
    expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker), 'the page was reloaded during the toggle').toBe(1);
  });

  test('[row 40] a dark choice made on one screen is still dark on the next, with no reload', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 7));
    await expect(themeToggle(page)).toBeVisible();
    await themeToggle(page).click();
    await expect.poll(() => theme(page)).toBe('dark');
    const darkBackground = await bodyBackground(page);
    await page.getByTestId('language-en').click();
    await expect(page.getByTestId('region-fixture_district_one')).toBeVisible();
    expect(await theme(page)).toBe('dark');
    expect(await bodyBackground(page)).toBe(darkBackground);
    await page.getByTestId('region-fixture_district_one').click();
    await expect(page.getByTestId('first-name')).toBeVisible();
    expect(await theme(page)).toBe('dark');
    expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(7);
  });

  test('[row 40] the choice survives a reload in browser offline mode, set before first paint', async ({ context, page }) => {
    await watchTheme(page);
    await page.goto('/');
    await themeToggle(page).click();
    await expect.poll(() => theme(page)).toBe('dark');
    await goOffline(context, page);
    const response = await page.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(themeToggle(page)).toBeVisible();
    expect(await theme(page)).toBe('dark');
    expect(await themeAtDcl(page), 'the saved dark theme must be applied by DOMContentLoaded').toBe('dark');
    expect(await themesSeen(page), 'a saved dark theme must never paint light first').not.toContain('light');
    // And back: toggling again is remembered the same way.
    await themeToggle(page).click();
    await expect.poll(() => theme(page)).toBe('light');
    await page.reload();
    await expect(themeToggle(page)).toBeVisible();
    expect(await theme(page)).toBe('light');
  });

  test('[row 40] the choice survives a reload with the preview server stopped', async ({ page }) => {
    const server = await startPreview(STOPPED_SERVER_PORT);
    try {
      await watchTheme(page);
      await page.goto(`${server.url}/`);
      await themeToggle(page).click();
      await expect.poll(() => theme(page)).toBe('dark');
      await page.locator('[data-testid="shell-status"][data-state="ready"]').first().waitFor({ state: 'attached', timeout: 30_000 });
      await server.stop();
      await page.reload();
      await expect(themeToggle(page)).toBeVisible();
      expect(await theme(page)).toBe('dark');
      expect(await themeAtDcl(page)).toBe('dark');
    } finally {
      await server.stop();
    }
  });
});
