// LNG-3 (row 26): "The picker works offline; switching language changes every string on screen."
// Kept apart because it is RED against the current app (see docs/reviews/p3-row26-language-packs.md):
// Hindi is downloaded only on the second launch, so in the first session a student who goes offline
// cannot switch to it. Uncommitted until app fixes it.
import { expect, networkOff, test } from './support/harness';
import { readFileSync } from 'node:fs';
import { DISTRICT } from './support/flow';
import { visibleLines } from './support/lines';

// The code the Hindi pack declares for itself, uppercased: the only code the header button may show (lead's ruling).
const hiCode = (JSON.parse(readFileSync('tests/fixtures/packs/lang-hi-v1/manifest.json', 'utf8')) as { language: string }).language.toUpperCase();

async function linesWithout(page: import('@playwright/test').Page, marker: string): Promise<string[]> {
  const lines = await visibleLines(page); // ADR-0043: minus the Intl month names and four-digit years in the birth selects
  return lines.filter((line) => !line.includes(marker));
}

test('[row 26] after install, the picker lists every language offline and Hindi switches every string with no network', async ({ context, page }) => {
  await page.goto('/');
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  // "Ready offline" means every file the student needs is stored, the bundled languages included.
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.reload();
  await page.getByTestId('change-language').click();
  await expect(page.getByTestId('language-en')).toBeVisible();
  await expect(page.getByTestId('language-hi')).toBeVisible();
  await page.getByTestId('language-hi').click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  expect((await linesWithout(page, 'FIXTURE हिन्दी पाठ')).filter((line) => line !== 'हिन्दी' && line !== hiCode)).toEqual([]);
});

