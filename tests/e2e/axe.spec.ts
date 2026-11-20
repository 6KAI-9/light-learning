// Row 46, A11Y-2, ADR-0035 (7): axe-core finds no serious or critical violation on any release-2 screen in the
// light and dark themes (and the high-contrast set on the landing page), and the keyboard reaches the header and
// the auth card in reading order with a visible focus indicator.
// The device colour scheme is emulated, and each screen first checks <html data-theme> really is that theme,
// so a page that ignores the theme cannot pass in the wrong one.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { NAME, a11yButton, closePanel, eachScreen, openPanel, panel, setting, theme, themeToggle } from './support/v3';

/** ADR-0037: every first visit is light, so a dark run first toggles to dark; the saved choice then holds on every screen. */
async function chooseTheme(page: Page, wanted: 'light' | 'dark'): Promise<void> {
  await page.goto('/');
  if ((await theme(page)) !== wanted) await themeToggle(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', wanted);
}

const BLOCKING = new Set(['serious', 'critical']);

async function blockingViolations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return result.violations
    .filter((v) => BLOCKING.has(v.impact ?? ''))
    .map((v) => `${v.id} (${v.impact}): ${v.help} -> ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test(`[row 46] axe finds no serious or critical violation on any screen in the ${scheme} theme`, async ({ page }) => {
      test.setTimeout(240_000);
      await chooseTheme(page, scheme);
      const found: string[] = [];
      await eachScreen(page, async (screen) => {
        await expect(page.locator('html'), `${screen.name}: the ${scheme} theme is applied`).toHaveAttribute('data-theme', scheme);
        for (const violation of await blockingViolations(page)) found.push(`${screen.name}: ${violation}`);
      });
      expect(found).toEqual([]);
    });

    test(`[row 46] axe finds no serious or critical violation with the accessibility panel open in the ${scheme} theme`, async ({ page }) => {
      await chooseTheme(page, scheme);
      await openPanel(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      expect(await blockingViolations(page)).toEqual([]);
    });
  });
}

test('[row 46] axe finds no serious or critical violation on the landing page and the panel in the high-contrast theme', async ({ page }) => {
  await page.goto('/');
  await openPanel(page);
  await setting(page, /high contrast/i).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast');
  expect(await theme(page)).toBe('contrast');
  const inPanel = await blockingViolations(page);
  await closePanel(page);
  expect([...inPanel, ...(await blockingViolations(page))]).toEqual([]);
});

// ------------------------------------------------------------------------------------------ keyboard

interface Focus {
  name: string;
  tag: string;
  role: string | null;
  top: number;
  left: number;
  inCard: boolean;
  inBanner: boolean;
  ring: boolean;
}

async function focused(page: Page): Promise<Focus> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const outline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0 && style.outlineColor !== 'rgba(0, 0, 0, 0)';
    const shadow = style.boxShadow !== 'none' && style.boxShadow !== '';
    const labelOf = (node: Element) => {
      const ref = node.getAttribute('aria-labelledby');
      return (node.getAttribute('aria-label') ?? (ref ? document.getElementById(ref)?.textContent : '') ?? '').trim();
    };
    const region = el.closest('[role="region"], section, form');
    return {
      name: (el.getAttribute('aria-label') ?? el.textContent ?? el.getAttribute('title') ?? '').trim().slice(0, 40),
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role'),
      top: box.top + window.scrollY,
      left: box.left + window.scrollX,
      inCard: !!region && /log ?in|sign ?up|welcome|get started/i.test(labelOf(region)),
      inBanner: !!el.closest('header, [role="banner"]'),
      ring: outline || shadow,
    };
  });
}

test('[row 46] Tab reaches the theme toggle, the accessibility button and the auth card in reading order, each with a visible focus ring', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: NAME.card }).first()).toBeVisible();
  await expect(a11yButton(page)).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  const trail: Focus[] = [];
  const stop = (i: number): Focus => {
    const found = trail[i];
    if (!found) throw new Error(`no focus stop ${i}`);
    return found;
  };
  for (let i = 0; i < 45; i += 1) {
    await page.keyboard.press('Tab');
    trail.push(await focused(page));
    if (trail.length > 3 && trail.some((f) => f.inCard) && !stop(trail.length - 1).inCard && !stop(trail.length - 1).inBanner) break;
  }
  const names = trail.map((f) => `${f.tag}:${f.name}`);
  const themeAt = trail.findIndex((f) => f.inBanner && NAME.theme.test(f.name));
  const a11yAt = trail.findIndex((f) => f.inBanner && NAME.a11y.test(f.name));
  const cardAt = trail.findIndex((f) => f.inCard);
  expect(themeAt, `Tab never reached the theme toggle: ${names.join(' > ')}`).toBeGreaterThanOrEqual(0);
  expect(a11yAt, `Tab never reached the accessibility button: ${names.join(' > ')}`).toBeGreaterThanOrEqual(0);
  expect(cardAt, `Tab never reached a control inside the auth card: ${names.join(' > ')}`).toBeGreaterThanOrEqual(0);
  // Reading order on a phone: header controls, then the card.
  expect(Math.max(themeAt, a11yAt), 'the header controls come before the auth card').toBeLessThan(cardAt);

  // On the way, the page never jumps back up: each stop is at or below the one before, within a row.
  for (let i = 1; i <= cardAt; i += 1) {
    expect(stop(i).top + 10, `Tab went from "${stop(i - 1).name}" back up to "${stop(i).name}"`).toBeGreaterThanOrEqual(stop(i - 1).top);
  }
  // Every stop has a visible focus indicator.
  const noRing = trail.filter((f) => !f.ring).map((f) => `${f.tag}:${f.name}`);
  expect(noRing, 'focused elements with neither an outline nor a box-shadow').toEqual([]);
});

test('[row 46] the accessibility panel can be opened and closed from the keyboard, and focus returns to its button', async ({ page }) => {
  await page.goto('/');
  await a11yButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(panel(page)).toBeVisible();
  // Focus has moved into the panel.
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"], [role="region"], [role="complementary"], [role="group"]'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(a11yButton(page)).toBeFocused();
});

test('[row 46] every icon-only button on the landing page has an accessible name', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: NAME.card }).first()).toBeVisible();
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll('button, a[href], [role="button"], [role="link"]')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .filter((el) => !((el.getAttribute('aria-label') ?? '').trim() || (el.getAttribute('aria-labelledby') ?? '') || (el.textContent ?? '').trim() || (el.getAttribute('title') ?? '').trim()))
      .map((el) => `${el.tagName.toLowerCase()}[${el.getAttribute('data-testid') ?? ''}]`),
  );
  expect(unnamed).toEqual([]);
});
