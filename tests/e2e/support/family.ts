// Shared steps for the family-step specs (P4): reach Asha's family screen offline, read what it shows.
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff } from './harness';
import { PIN_A, setUpAsha, unlock } from './flow';

/** Asha (born 2009-03, so 17 on the fixture clock) finishes the interview and opens the family screen offline. */
export async function openFamilyOffline(context: BrowserContext, page: Page): Promise<void> {
  await setUpAsha(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-family').click();
  await expect(page.getByTestId('family-summary')).toBeVisible();
}

/** The sentences the family screen shows, in order. */
export const summaryLines = (page: Page): Promise<string[]> =>
  page.locator('[data-testid^="summary-sentence-"]').evaluateAll((nodes) => nodes.map((node) => (node.textContent ?? '').trim()));
