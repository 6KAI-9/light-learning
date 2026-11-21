// LNG-1, LNG-3 (row 26): a new data pack or language pack loads with no code change; the picker
// offers English and Hindi first, works offline, and switches every string.
// The fixture packs carry the proof: lang-qaa-v1 is a stub language (every sentence is "[qaa] <key>",
// not bundled, so it is downloaded on demand) and fixture_district_two-v1 is a second district.
// The app has no knowledge of either; they exist only in tests/fixtures/packs/index.json.
import type { Page } from '@playwright/test';
import { expect, networkOff, test } from './support/harness';
import { readFileSync } from 'node:fs';
import { DISTRICT, PIN_A, createProfile, nextScreen } from './support/flow';
import { visibleLines } from './support/lines';

const secondDistrict = (JSON.parse(readFileSync('tests/fixtures/packs/fixture_district_two-v1/opportunities.json', 'utf8')) as { opportunities: { name_en: string }[] }).opportunities.map((item) => item.name_en);
const QAA = '[qaa] ';
/** The code a language pack declares for itself (its manifest), uppercased: what the header button may show. */
const packCode = (code: string): string =>
  (JSON.parse(readFileSync(`tests/fixtures/packs/lang-${code}-v1/manifest.json`, 'utf8')) as { language: string }).language.toUpperCase();
const SECOND = 'fixture_district_two';

/** Visible text lines on the page that do not carry the language's marker. */
async function linesWithout(page: Page, marker: string, code = ''): Promise<string[]> {
  const lines = await visibleLines(page); // ADR-0043: minus the Intl month names and four-digit years in the birth selects
  // The header's language button may show the active pack's own language code. It comes from the pack manifest, so it is allowed
  // only when it equals that code, uppercased (lead's ruling); any other typed-in text still fails.
  return lines.filter((line) => !line.includes(marker) && (code === '' || line !== code));
}

test('[row 26] the first-run picker offers English and Hindi first, then the on-demand pack, each in its own name', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('language-en')).toBeVisible();
  const order = await page.locator('[data-testid^="language-"]:not([data-testid$="-speak"]):not([data-testid$="-unreviewed"])').evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-testid')),
  );
  expect(order).toEqual(['language-en', 'language-hi', 'language-qaa']);
  await expect(page.getByTestId('language-en')).toContainText('English');
  await expect(page.getByTestId('language-hi')).toContainText('हिन्दी');
  await expect(page.getByTestId('language-qaa')).toContainText('qaa stub');
  // Every language, bundled or on demand, can have its name spoken.
  for (const language of ['en', 'hi', 'qaa']) await expect(page.getByTestId(`language-${language}-speak`)).toBeVisible();
});

test('[row 26] switching language from a screen changes every string and does not fetch the data pack again', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  const dataPackRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('fixture_district_one-v1/')) dataPackRequests.push(request.url());
  });
  await page.getByTestId('change-language').click();
  await page.getByTestId('language-hi').click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  // Every line of text on the screen is a Hindi pack item. The only exception is the language button, which shows the name in its own script.
  const untranslated = await linesWithout(page, 'FIXTURE हिन्दी पाठ', packCode('hi'));
  expect(untranslated.filter((line) => line !== 'हिन्दी')).toEqual([]);
  expect(dataPackRequests).toEqual([]);
});

test('[row 26] a language pack no code knows about downloads on demand, switches every string, and stays after an offline reload', async ({ context, page }) => {
  await page.goto('/');
  await page.getByTestId('language-qaa').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'qaa');
  // ADR-0038: the header shows the pack's code (icon only on a phone), no longer its native name, so every line is a pack item.
  expect(await linesWithout(page, QAA, packCode('qaa'))).toEqual([]);
  // Not reviewed, and the picker says so: AI-1, LNG-4.
  await page.getByTestId('change-language').click();
  await expect(page.getByTestId('language-qaa-unreviewed')).toBeVisible();
  await networkOff(context, page);
  await page.goto('/');
  await expect(page.getByTestId('first-name')).toBeVisible();
  // ADR-0038: the header shows the pack's code (icon only on a phone), no longer its native name, so every line is a pack item.
  expect(await linesWithout(page, QAA, packCode('qaa'))).toEqual([]);
});

test('[row 26] a second district pack loads with no code change: its own questions and its own opportunities', async ({ context, page }) => {
  await page.goto('/');
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${SECOND}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  expect(await nextScreen(page, null)).toBe('question:q_fixture_two_year');
  // "I don't know" is always allowed (INT-3), so the walk to the matches needs no hand-worked answer.
  for (let guard = 0; guard < 6 && !(await page.getByTestId('matches').isVisible()); guard += 1) {
    const dontKnow = page.getByTestId('answer-dont-know');
    if (await dontKnow.isVisible()) await dontKnow.click();
    else await page.getByTestId('next').click();
  }
  await expect(page.getByTestId('matches')).toBeVisible();
  // The second district's two opportunities, and none of the first district's eighteen.
  for (const name of secondDistrict) await expect(page.getByTestId('matches')).toContainText(name);
  await expect(page.getByTestId('match-opp_fixture_a')).toHaveCount(0);
});

test.describe('language button code', () => {
  test.use({ viewport: { width: 480, height: 800 } });

  test('[row 26] the header language button shows the active pack\'s own code, uppercased, and it changes when the language switches', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('language-en').click();
    await page.getByTestId(`region-${DISTRICT}`).click();
    await expect(page.getByTestId('first-name')).toBeVisible();
    const button = page.getByRole('banner').getByRole('button', { name: /language/i }).first();
    await expect(button).toContainText(packCode('en'));
    await page.getByTestId('change-language').click();
    await page.getByTestId('language-hi').click();
    await expect(page.getByTestId('first-name')).toBeVisible();
    await expect(page.getByRole('banner').getByRole('button', { name: /language/i }).first()).toContainText(packCode('hi'));
    expect(packCode('hi'), 'the code is the pack\'s, not a constant').not.toBe(packCode('en'));
    await page.getByTestId('change-language').click();
    await page.getByTestId('language-qaa').click();
    await expect(page.getByTestId('first-name')).toBeVisible();
    await expect(page.getByRole('banner').getByRole('button', { name: /language/i }).first()).toContainText(packCode('qaa'));
  });
});
