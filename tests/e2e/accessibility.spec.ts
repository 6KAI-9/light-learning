// Accessibility checks the P2 gate asks for (ROADMAP §15 P2; CLAUDE.md: tap targets at least 48 dp,
// WCAG 2.1 AA). Colour contrast is worked out by hand in docs/reviews/p2-student-flow.md from the
// colour tokens, because a computed-style check cannot see through gradients or images.
//
// These run on the real screens, one audit per screen a student sees on the demo path:
//   - 2.5.5 / CLAUDE.md: every visible control is at least 48 x 48 CSS px
//   - 4.1.2: every control has a name that is not empty
//   - 1.1.1: every image has an `alt` attribute (empty alt is allowed only for a decorative picture)
//   - 1.3.1: each screen has exactly one level-1 heading
//   - 3.1.1: the page's language is the language the student chose
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import {
  PIN_A,
  ashaWalk,
  chooseLanguageAndRegion,
  createProfile,
  openMatch,
  walkAsha,
} from './support/flow';

const MIN_TARGET = 48;

interface Audit {
  tooSmall: string[];
  unnamed: string[];
  noAlt: string[];
  headings: number;
}

async function audit(page: Page): Promise<Audit> {
  return page.evaluate((min) => {
    const visible = (el: Element) => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    };
    const label = (el: Element) => `${el.tagName.toLowerCase()}[${el.getAttribute('data-testid') ?? el.textContent?.trim().slice(0, 20) ?? ''}]`;
    const controls = [...document.querySelectorAll('button, a[href], input, [role="checkbox"], [role="button"]')].filter(visible);
    const name = (el: Element) =>
      (el.getAttribute('aria-label') ?? '').trim() ||
      (el.getAttribute('aria-labelledby') ? 'labelled' : '') ||
      (el.textContent ?? '').trim() ||
      (el.getAttribute('title') ?? '').trim() ||
      ((el as HTMLInputElement).labels?.length ? 'labelled' : '') ||
      (el.getAttribute('placeholder') ?? '').trim();
    return {
      tooSmall: controls
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width < min || box.height < min;
        })
        .map(label),
      unnamed: controls.filter((el) => !name(el)).map(label),
      noAlt: [...document.querySelectorAll('img')].filter((el) => !el.hasAttribute('alt')).map(label),
      headings: [...document.querySelectorAll('h1')].filter(visible).length,
    };
  }, MIN_TARGET);
}

async function expectClean(page: Page, screen: string): Promise<void> {
  const found = await audit(page);
  expect(found.tooSmall, `${screen}: controls under ${MIN_TARGET} px`).toEqual([]);
  expect(found.unnamed, `${screen}: controls with no name`).toEqual([]);
  expect(found.noAlt, `${screen}: images with no alt`).toEqual([]);
  expect(found.headings, `${screen}: level-1 headings`).toBe(1);
}

test('[row 2] setup screens: every control is 48 px or more, named, with one heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('language-en')).toBeVisible();
  await expectClean(page, 'language');
  await page.getByTestId('language-en').click();
  await expect(page.getByTestId('region-fixture_district_one')).toBeVisible();
  await expectClean(page, 'region');
  await page.getByTestId('region-fixture_district_one').click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expectClean(page, 'profile name');
  // AUTH-2: the picture, birth month and year and class or stage are on the same details screen as the name.
  await page.getByTestId('first-name').fill('Asha');
  await page.getByTestId('avatar_sun').click();
  await page.getByLabel(/birth.?month/i).selectOption('03');
  await page.getByLabel(/birth.?year/i).selectOption('2009');
  await page.getByLabel(/class.?or.?stage/i).selectOption('class_12');
  await expectClean(page, 'profile details');
  await page.getByTestId('next').click();
  await expect(page.getByTestId('pin-key-1')).toBeVisible();
  await expectClean(page, 'PIN pad');
});

test('[row 3] interview, matches, opportunity and "Why?" screens: 48 px, named, one heading', async ({ page }) => {
  await chooseLanguageAndRegion(page);
  await createProfile(page, 'Asha', PIN_A);
  await expectClean(page, 'home');
  await page.getByTestId('start-interview').click();
  await expect(page.getByTestId('question')).toBeVisible();
  await expectClean(page, `interview: ${ashaWalk[0]?.question_id ?? 'first question'}`);
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
  await expectClean(page, 'matches');
  await openMatch(page, 'a');
  await expectClean(page, 'opportunity');
  await page.getByTestId('why').click();
  await expect(page.getByTestId('why-list')).toBeVisible();
  await expectClean(page, 'why');
});

test('[row 3] the page language follows the language the student chose (WCAG 3.1.1)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('language-hi')).toBeVisible();
  await page.getByTestId('language-hi').click();
  await expect(page.getByTestId('region-fixture_district_one')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
});
