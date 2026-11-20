// Rows 42 and 43 (e2e half), UI-2, UI-3: the landing page on a 360 px phone.
//   row 42: no horizontal scroll, every control 48 x 48 px or more, the auth card inside the first two
//           screen-heights, the notice strip names the pack's nearest deadline and stays dismissed after a reload,
//           the page works offline once the "Ready offline" badge shows.
//   row 43: the images the landing page loads weigh at most 400 KB together, and every image has an alt.
//
// Which opportunity the notice strip must name (worked by hand, not read from the app). The e2e build serves the
// fixture pack, whose manifest fixes the clock at Mon 23 Nov 2026 11:00 IST (the demo clock; consent.spec.ts
// relies on the same clock). Fixture timing rows with a closing date that is not in the past on that day
// (announced windows only; a window with no closing date has no deadline, last-cycle and rolling rows have none):
//   opp_fixture_l  closes 2026-11-23  (today, still open until the end of the day)
//   opp_fixture_r  closes 2026-11-28  (second row; the first row closes 2026-12-03)
//   opp_fixture_q  closes 2026-12-05, opp_fixture_p 2026-12-08, opp_fixture_b 2026-12-07, opp_fixture_a 2026-12-23,
//   opp_fixture_k / opp_fixture_n 2027-01-02, d / h 2027-01-22
// Closed before the clock: opp_fixture_f (2026-10-24). The nearest deadline is therefore opp_fixture_l (23 Nov),
// (Lead ruling, ADR engine rule: app/core/timing/state.ts treats a window as past only when closes_on < today, so a
// window closing on the demo day is still current, closing_soon with 0 days to close.) The nearest upcoming deadline
// among current windows is therefore opp_fixture_l (23 Nov). Anything else fails, including opp_fixture_r (28 Nov).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect, startPreview, test, waitForOfflineShell } from './support/harness';
import { PIN_A, createProfile, chooseLanguageAndRegion, opportunity } from './support/flow';
import { NAME, banner, goOffline } from './support/v3';

const STOPPED_SERVER_PORT = 4176;
const VIEW = { width: 360, height: 640 };
const MIN_TARGET = 48;
const IMAGE_BUDGET = 400 * 1024;

const card = (page: Page) => page.getByRole('region', { name: NAME.card }).first();
const notice = (page: Page) => page.getByRole('region', { name: NAME.notice }).or(page.getByRole('status', { name: NAME.notice })).first();

const EXPECTED_NOTICE = [{ opportunity: 'l', day: 23 }] as const;

const MONTH = /\b(nov|november)\b/i;
const hasDay = (text: string, day: number) => new RegExp(`(^|\\D)0?${day}(\\D|$)`).test(text);

test.describe('landing page at 360 px', () => {
  test.use({ viewport: VIEW });

  test('[row 42] no horizontal page scroll, and no clipped content at the right edge', async ({ page }) => {
    await page.goto('/');
    await expect(card(page)).toBeVisible();
    const overflow = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      bodyScroll: document.body.scrollWidth,
    }));
    expect(overflow.scroll, `scrollWidth ${overflow.scroll} vs clientWidth ${overflow.client}`).toBeLessThanOrEqual(overflow.client);
    expect(overflow.bodyScroll).toBeLessThanOrEqual(overflow.client);
  });

  test('[row 42] every visible control is at least 48 x 48 px', async ({ page }) => {
    await page.goto('/');
    await expect(card(page)).toBeVisible();
    const small = await page.evaluate((min) => {
      const visible = (el: Element) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      };
      const selector = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"]';
      return [...document.querySelectorAll(selector)]
        .filter(visible)
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width < min - 0.5 || box.height < min - 0.5;
        })
        .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
    }, MIN_TARGET);
    expect(small, 'controls under 48 x 48 CSS px').toEqual([]);
  });

  test('[row 42] the auth card starts within the first two screen-heights', async ({ page }) => {
    await page.goto('/');
    await expect(card(page)).toBeVisible();
    const { top, height } = await card(page).evaluate((el) => ({
      top: el.getBoundingClientRect().top + window.scrollY,
      height: window.innerHeight,
    }));
    expect(top, `the card starts ${Math.round(top)} px down; two screens are ${2 * height} px`).toBeLessThan(2 * height);
    await card(page).scrollIntoViewIfNeeded();
    await expect(card(page)).toBeInViewport();
  });

  test('[row 42] the notice strip names the nearest upcoming deadline from the pack, with its date', async ({ page }) => {
    await page.goto('/');
    const strip = notice(page);
    await expect(strip, 'a notice strip (region or status named "notice"/"announcement")').toBeVisible({ timeout: 20_000 });
    const text = (await strip.innerText()).replace(/\s+/g, ' ');
    const matches = EXPECTED_NOTICE.filter(({ opportunity: letter, day }) => {
      const name = opportunity(letter).name_en;
      return text.includes(name) && MONTH.test(text) && hasDay(text, day);
    });
    expect(matches.length, `the strip said: "${text}". It must name opportunity L with 23 Nov (see the comment at the top of this file)`).toBe(1);
    // Never a date from another opportunity, and never last cycle's.
    for (const letter of ['r', 'b', 'p', 'q', 'a', 'f', 'e', 'h']) {
      expect(text, `the strip must not name ${letter}`).not.toContain(opportunity(letter).name_en);
    }
  });

  test('[row 42] dismissing the notice strip is remembered after a reload', async ({ page }) => {
    await page.goto('/');
    await expect(notice(page)).toBeVisible({ timeout: 20_000 });
    await notice(page).getByRole('button', { name: NAME.dismiss }).click();
    await expect(notice(page)).toBeHidden();
    await page.reload();
    await expect(card(page)).toBeVisible();
    await expect(notice(page)).toBeHidden();
  });

  test('[row 42] after the Ready offline badge the landing page reloads with the network off', async ({ context, page }) => {
    await page.goto('/');
    await expect(card(page)).toBeVisible();
    await goOffline(context, page);
    const response = await page.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(banner(page).getByRole('link', { name: NAME.home })).toBeVisible();
    await expect(card(page)).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText(NAME.readyOffline);
  });

  test('[row 42] the landing page reloads with the preview server stopped', async ({ page }) => {
    const server = await startPreview(STOPPED_SERVER_PORT);
    try {
      await page.goto(`${server.url}/`);
      await expect(card(page)).toBeVisible();
      await waitForOfflineShell(page);
      await server.stop();
      await page.reload();
      await expect(banner(page).getByRole('link', { name: NAME.home })).toBeVisible();
      await expect(card(page)).toBeVisible();
    } finally {
      await server.stop();
    }
  });
});

// ------------------------------------------------------------------------------------------ row 43

interface ImageAudit {
  noAlt: string[];
  decorativeNotHidden: string[];
  unnamedSvg: string[];
  count: number;
}

async function auditImages(page: Page): Promise<ImageAudit> {
  return page.evaluate(() => {
    const label = (el: Element) => `${el.tagName.toLowerCase()}[${el.getAttribute('src') ?? el.getAttribute('data-testid') ?? ''}]`;
    const imgs = [...document.querySelectorAll('img')];
    const decorative = (el: Element) => el.getAttribute('aria-hidden') === 'true' || ['presentation', 'none'].includes(el.getAttribute('role') ?? '');
    return {
      count: imgs.length,
      noAlt: imgs.filter((el) => !el.hasAttribute('alt')).map(label),
      // alt="" says "decorative", so the image must also be hidden from assistive technology.
      decorativeNotHidden: imgs.filter((el) => el.getAttribute('alt') === '' && !decorative(el)).map(label),
      unnamedSvg: [...document.querySelectorAll('svg[role="img"]')]
        .filter((el) => !(el.getAttribute('aria-label') ?? '').trim() && !el.getAttribute('aria-labelledby') && !el.querySelector('title'))
        .map(label),
    };
  });
}

test.describe('images (UI-3)', () => {
  test.use({ viewport: VIEW });

  test('[row 43] the landing page loads at most 400 KB of images, and every image has an alt', async ({ page }) => {
    const sizes: { url: string; bytes: number }[] = [];
    page.on('response', async (response) => {
      const type = response.request().resourceType();
      const isImage = type === 'image' || /^image\//.test(response.headers()['content-type'] ?? '');
      if (!isImage) return;
      try {
        sizes.push({ url: response.url(), bytes: (await response.body()).length });
      } catch {
        // A redirect or cached response without a body counts as zero bytes.
      }
    });
    await page.goto('/');
    await expect(card(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    // Scroll through the page so images below the fold (lazy-loaded) are fetched and counted too.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 300) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
    });
    await page.waitForLoadState('networkidle');
    const total = sizes.reduce((sum, item) => sum + item.bytes, 0);
    expect(total, `landing images total ${total} bytes: ${sizes.map((s) => `${s.url} ${s.bytes}`).join('; ')}`).toBeLessThanOrEqual(IMAGE_BUDGET);

    const found = await auditImages(page);
    expect(found.noAlt, 'images with no alt attribute').toEqual([]);
    expect(found.decorativeNotHidden, 'alt="" images that are not hidden from assistive technology').toEqual([]);
    expect(found.unnamedSvg, 'svg role=img with no name').toEqual([]);
  });

  test('[row 43] the profile picker (avatars) also has an alt on every image', async ({ page }) => {
    await chooseLanguageAndRegion(page);
    await createProfile(page, 'Asha', PIN_A);
    await page.goto('/');
    await expect(page.getByTestId('profile-Asha')).toBeVisible();
    const found = await auditImages(page);
    expect(found.noAlt, 'images with no alt attribute').toEqual([]);
    expect(found.decorativeNotHidden).toEqual([]);
    expect(found.unnamedSvg).toEqual([]);
  });

  test('[row 42] the fixture closing dates the notice-strip expectation relies on are still those worked by hand', () => {
    const raw = JSON.parse(readFileSync(path.resolve('tests/fixtures/packs/fixture_district_one-v1/opportunities.json'), 'utf8')) as {
      opportunities: { opportunity_id: string; timing_rows: { closes_on: string | null; timing_kind: string }[] }[];
    };
    const closing = (id: string) => raw.opportunities.find((o) => o.opportunity_id === id)?.timing_rows.map((t) => t.closes_on);
    expect(closing('opp_fixture_l')).toContain('2026-11-23');
    expect(closing('opp_fixture_r')).toContain('2026-11-28');
  });
});
