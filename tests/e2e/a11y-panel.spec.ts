// Row 45, A11Y-1, ADR-0035 (1): every accessibility setting (text size 100/125/150/200, high contrast,
// reduce motion, simple language, read aloud) applies at once with no reload, is announced through a live
// region, and persists after a reload with no network (both offline proofs). At 200% text no element's content
// overflows its box on any release-2 screen.
// The effect of a setting is read from the <html> attributes the ADR names (data-text-size, data-theme="contrast",
// data-motion="reduce") and, for text size, from the real computed font size. Simple language and read aloud have
// no visible effect in phase A (they need pack variants and audio), so they are proved by state, announcement and
// persistence.
import type { Page } from '@playwright/test';
import { expect, startPreview, test, waitForOfflineShell } from './support/harness';
import { PIN_A, setUpAsha, unlock } from './support/flow';
import {
  TEXT_SIZES,
  closePanel,
  eachScreen,
  goOffline,
  isOn,
  liveText,
  openPanel,
  setting,
  textSize,
  theme,
} from './support/v3';

const STOPPED_SERVER_PORT = 4177;

const htmlAttr = (page: Page, name: string) => page.locator('html').getAttribute(name);
const rootFontPx = (page: Page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));

const TOGGLES = [
  { key: 'high contrast', name: /high contrast/i, announce: /contrast/i },
  { key: 'reduce motion', name: /reduce motion|less motion/i, announce: /motion/i },
  { key: 'simple language', name: /simple language|simpler language/i, announce: /simple/i },
  { key: 'read aloud', name: /read (everything )?aloud|read everything/i, announce: /read|aloud|voice/i },
] as const;

/** Clicks a control and waits until a live region holds new text that mentions the setting. */
async function clickAndExpectAnnounced(page: Page, click: () => Promise<void>, announce: RegExp, what: string): Promise<void> {
  const before = await liveText(page);
  await click();
  await expect
    .poll(async () => {
      const now = await liveText(page);
      return now !== before && announce.test(now);
    }, { message: `${what}: a live region (aria-live, role=status or alert) must announce the change. Before: "${before}"`, timeout: 5_000 })
    .toBe(true);
}

async function applyEverything(page: Page): Promise<void> {
  await openPanel(page);
  const baseFont = await rootFontPx(page);
  expect((await htmlAttr(page, 'data-text-size')) ?? '100', 'default text size').toBe('100');
  let last = baseFont;
  for (const size of TEXT_SIZES.slice(1)) {
    const control = setting(page, textSize(size));
    await expect(control, `a control named ${size}%`).toBeVisible();
    await clickAndExpectAnnounced(page, () => control.click(), /text|size|%|percent|large/i, `text size ${size}%`);
    await expect(page.locator('html')).toHaveAttribute('data-text-size', String(size));
    expect(await isOn(control), `${size}% control reports itself selected`).toBe(true);
    const font = await rootFontPx(page);
    expect(font, `the root font must grow with ${size}%`).toBeGreaterThan(last);
    last = font;
  }
  expect(last / baseFont, '200% is twice 100% (within a pixel of rounding)').toBeGreaterThan(1.95);
  expect(last / baseFont).toBeLessThan(2.05);

  for (const toggle of TOGGLES) {
    const control = setting(page, toggle.name);
    await expect(control, `a control named ${toggle.key}`).toBeVisible();
    expect(await isOn(control), `${toggle.key} starts off`).toBe(false);
    await clickAndExpectAnnounced(page, () => control.click(), toggle.announce, toggle.key);
    expect(await isOn(control), `${toggle.key} reports itself on`).toBe(true);
  }
  expect(await theme(page), 'high contrast is the third token set').toBe('contrast');
  expect(await htmlAttr(page, 'data-motion'), 'reduce motion').toBe('reduce');
}

async function expectEverythingStillApplied(page: Page): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-text-size', '200');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await openPanel(page);
  expect(await isOn(setting(page, textSize(200))), '200% still selected').toBe(true);
  for (const toggle of TOGGLES) expect(await isOn(setting(page, toggle.name)), `${toggle.key} still on`).toBe(true);
}

test.describe('settings apply instantly, are announced, and persist offline', () => {
  test('[row 45] every setting applies with no reload, is announced, and shows its effect', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 45));
    await applyEverything(page);
    expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker), 'the page reloaded when a setting changed').toBe(45);
  });

  test('[row 45] each setting can be turned off again, and the page returns to the default', async ({ page }) => {
    await page.goto('/');
    await openPanel(page);
    const light = await theme(page);
    for (const toggle of TOGGLES) await setting(page, toggle.name).click();
    for (const toggle of TOGGLES) await setting(page, toggle.name).click();
    for (const toggle of TOGGLES) expect(await isOn(setting(page, toggle.name)), `${toggle.key} is off again`).toBe(false);
    expect(await theme(page), 'turning high contrast off restores the theme that was chosen before').toBe(light);
    expect(await htmlAttr(page, 'data-motion')).not.toBe('reduce');
    await setting(page, textSize(200)).click();
    await setting(page, textSize(100)).click();
    expect((await htmlAttr(page, 'data-text-size')) ?? '100').toBe('100');
  });

  test('[row 45] reduce motion really stops animation: no running CSS animation or long transition remains', async ({ page }) => {
    await page.goto('/');
    await openPanel(page);
    await setting(page, /reduce motion|less motion/i).click();
    await closePanel(page);
    const moving = await page.evaluate(() => {
      const running = document.getAnimations().filter((a) => a.playState === 'running' && (a.effect?.getComputedTiming().duration as number) > 1);
      const longTransitions = [...document.querySelectorAll('*')].filter((el) => {
        const s = getComputedStyle(el);
        return s.transitionDuration.split(',').some((d) => parseFloat(d) > 0.01) || s.animationDuration.split(',').some((d) => parseFloat(d) > 0.01 && s.animationName !== 'none');
      });
      return { running: running.length, long: longTransitions.length };
    });
    expect(moving.running, 'running animations').toBe(0);
    expect(moving.long, 'elements with a non-zero transition or animation duration').toBe(0);
  });

  test('[row 45] the settings survive a reload in browser offline mode', async ({ context, page }) => {
    await page.goto('/');
    await applyEverything(page);
    await closePanel(page);
    await goOffline(context, page);
    const response = await page.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    await expectEverythingStillApplied(page);
  });

  test('[row 45] the settings survive a reload with the preview server stopped', async ({ page }) => {
    const server = await startPreview(STOPPED_SERVER_PORT);
    try {
      await page.goto(`${server.url}/`);
      await applyEverything(page);
      await closePanel(page);
      await waitForOfflineShell(page);
      await server.stop();
      await page.reload();
      await expectEverythingStillApplied(page);
    } finally {
      await server.stop();
    }
  });

  test('[row 45] a student\'s settings follow them: set on the landing page, still applied after unlocking a profile', async ({ page }) => {
    await setUpAsha(page);
    await page.goto('/');
    await openPanel(page);
    await setting(page, textSize(150)).click();
    await closePanel(page);
    await unlock(page, 'Asha', PIN_A);
    await expect(page.locator('html')).toHaveAttribute('data-text-size', '150');
  });
});

// ------------------------------------------------------------------------------------ 200% text overflow

interface Overflow {
  page: number;
  clipped: string[];
}

async function overflow(page: Page): Promise<Overflow> {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      // Boxes of 2 px or less are visually hidden text for screen readers (live regions), not clipped content.
      return box.width > 2 && box.height > 2 && style.visibility !== 'hidden' && style.display !== 'none';
    };
    const hasOwnText = (el: Element) => [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    const isScroller = (el: Element) => /(auto|scroll)/.test(getComputedStyle(el).overflowX);
    const tag = (el: Element) => `${el.tagName.toLowerCase()}[${(el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}] ${el.scrollWidth}>${el.clientWidth}`;
    const clipped = [...document.querySelectorAll('body *')]
      .filter((el) => visible(el) && hasOwnText(el) && !isScroller(el))
      // An inline element has no box of its own width in scrollWidth terms: check its block container instead.
      .filter((el) => getComputedStyle(el).display !== 'inline' && el.scrollWidth > el.clientWidth + 1)
      .map(tag);
    // Text that sits in an inline element (a link inside a paragraph) overflows through its container.
    const inlineClipped = [...document.querySelectorAll('body *')]
      .filter((el) => visible(el) && hasOwnText(el) && getComputedStyle(el).display === 'inline')
      .map((el) => el.parentElement)
      .filter((p): p is HTMLElement => !!p && visible(p) && !isScroller(p) && p.scrollWidth > p.clientWidth + 1)
      .map(tag);
    return {
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      clipped: [...new Set([...clipped, ...inlineClipped])],
    };
  });
}

test('[row 45] at 200% text no element overflows its box and the page has no sideways scroll, on every R2 screen', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await openPanel(page);
  await setting(page, textSize(200)).click();
  await expect(page.locator('html')).toHaveAttribute('data-text-size', '200');
  await closePanel(page);
  const problems: string[] = [];
  await eachScreen(page, async (screen) => {
    // Screens reached by page.goto reload the page; the saved setting must still be on.
    await expect(page.locator('html'), `${screen.name}: 200% still applied`).toHaveAttribute('data-text-size', '200');
    const found = await overflow(page);
    if (found.page > 0) problems.push(`${screen.name}: the page scrolls sideways by ${found.page}px`);
    for (const item of found.clipped) problems.push(`${screen.name}: ${item}`);
  });
  expect(problems).toEqual([]);
});

test('[row 45] the accessibility panel itself fits at 200% text', async ({ page }) => {
  await page.goto('/');
  await openPanel(page);
  await setting(page, textSize(200)).click();
  const found = await overflow(page);
  expect(found.page, 'sideways scroll').toBeLessThanOrEqual(0);
  expect(found.clipped).toEqual([]);
});
