// LNG-4 (row 32, SHOULD): an on-demand language downloads from the picker, then the whole interview
// runs in it in airplane mode, labelled unreviewed. The fixture's stub language `qaa` stands in for
// Telugu (every sentence is "[qaa] <key>", not bundled, machine translated). The real Telugu pack is
// checked the same way by a human with a Telugu speaker.
import { expect, networkOff, test } from './support/harness';
import { PIN_A, DISTRICT, createProfile, walkAsha } from './support/flow';

test('[row 32] an on-demand language downloads from the picker and the whole interview runs in it offline, marked unreviewed', async ({ context, page }) => {
  await page.goto('/');
  await expect(page.getByTestId('language-qaa-unreviewed')).toBeVisible();
  await page.getByTestId('language-qaa').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.reload();
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  await expect(page.getByTestId('question')).toContainText('[qaa] ');
  await walkAsha(page); // every question, interest cards and the why-we-ask screen, by taps
  await expect(page.getByTestId('matches')).toBeVisible();
  await expect(page.getByTestId('matches')).toContainText('[qaa] ');
  // The label stays visible where the student chooses the language.
  await page.getByTestId('change-language').click();
  await expect(page.getByTestId('language-qaa-unreviewed')).toBeVisible();
});
