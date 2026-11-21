// NAV-1 (row 56), e2e half: with the demo clock fixed, the bell lists exactly the expected deadline alerts for the opportunities the
// student matched, with an unread count; tapping an alert marks it read and that persists offline. The alert LOGIC is the app's own
// unit test (row 56 is Unit + e2e); this file is what a student sees.
//
// HAND-WORKING. The fixture clock is D = 2026-11-23 (the second district's manifest, fixture: true). Windows (tests/fixtures/src/opportunities.mjs):
//   H  announced window D-20 to D+7    closes 30 Nov: closing soon, 7 days left          -> "closes in 7 days"
//   I  announced window D+10 to D+40   opens 3 Dec:   opens later, 10 days away          -> "opens soon"
//   C  announced window D-2 to D+40    opened 21 Nov: open now, opened 2 days ago         -> "now open"
//   K  announced window D-5 to D+5     closes in 5 days AND opened 5 days ago, but a girl is Not eligible: no alert may name it.
//   Every other opportunity is rolling, long open (D, F, G: opened 30 to 40 days ago, closing in 30 days or more), opens far later
//   (E, 60 days), or not shown to a girl (B), so none of them has a deadline worth an alert.
// Ira (a girl, no Not-eligible opportunity among those) therefore has exactly three alerts: H closes, I opens, C open.
// Hari (a boy): K is Eligible for him, so K closes in 5 days is added; C is Not eligible for him, so C has no alert. D, E are Not eligible.
// ASSUMED RULES (to be confirmed by the lead's ruling, see docs/reviews/v3-phase-c-d.md): "closes" for a current window closing within
// 14 days (the TIM-1 closing soon), "opens soon" for a window opening within 14 days, "now open" for a window that opened within the last
// 7 days. No fixture opportunity sits near an edge of those limits: 7, 10 and 2 days, against 14, 14 and 7.
import type { Page } from '@playwright/test';
import { expect, networkOff, startPreview, test, waitForOfflineShell } from './support/harness';
import { PIN_A, createProfile, unlock } from './support/flow';
import {
  alertItem,
  alertsPanel,
  itemsOf,
  nameOf,
  openAlerts,
  setUpDiscovery,
  unreadCount,
  chooseLanguageAndDistrictTwo,
  answerInterviewFor,
} from './support/discover';

const en = itemsOf('en');
const sentence = (key: string, values: Record<string, string>): string => {
  let out = en.get(key)?.text ?? '';
  if (!out) throw new Error(`the fixture pack has no item ${key}`);
  for (const [name, value] of Object.entries(values)) out = out.replace(`{${name}}`, value);
  return out;
};
const CLOSES_H = sentence('ui.alert_closes', { name: nameOf('two_h'), days: '7' });
const OPENS_I = sentence('ui.alert_opens_soon', { name: nameOf('two_i') });
const OPEN_C = sentence('ui.alert_now_open', { name: nameOf('two_c') });
const STOPPED_SERVER_PORT = 4177;

const ira = (page: Page) => setUpDiscovery(page, (p, name, pin) => createProfile(p, name, pin), 'per_fixture_two_ira', 'Ira', PIN_A);
const alertIds = (page: Page): Promise<string[]> =>
  page.locator('[data-testid^="alert-"]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid') ?? '').sort());

test('[row 56] the bell lists exactly the three expected alerts, with the unread count, and no alert for an opportunity the student is not matched with', async ({ page, pageErrors }) => {
  await ira(page);
  expect(await unreadCount(page)).toBe(3);
  await openAlerts(page);
  expect(await alertIds(page)).toEqual([
    'alert-opp_fixture_two_c-open',
    'alert-opp_fixture_two_h-closes',
    'alert-opp_fixture_two_i-opens',
  ]);
  await expect(alertItem(page, 'two_h', 'closes')).toContainText(CLOSES_H);
  await expect(alertItem(page, 'two_i', 'opens')).toContainText(OPENS_I);
  await expect(alertItem(page, 'two_c', 'open')).toContainText(OPEN_C);
  for (const kind of ['closes', 'opens', 'open'] as const) {
    await expect(page.getByTestId(`alert-opp_fixture_two_k-${kind}`), `K is Not eligible for Ira (${kind})`).toHaveCount(0);
  }
  for (const letter of ['two_a', 'two_b', 'two_d', 'two_e', 'two_f', 'two_g', 'two_j']) {
    await expect(page.locator(`[data-testid^="alert-opp_fixture_${letter}-"]`), `${letter} has no deadline alert`).toHaveCount(0);
  }
  for (const id of await alertIds(page)) await expect(page.getByTestId(id)).toHaveAttribute('data-read', 'false');
  expect(pageErrors).toEqual([]);
});

test('[row 56] a boy gets the closing alert for K, which is Eligible for him, and none for C, which is not', async ({ page }) => {
  await chooseLanguageAndDistrictTwo(page);
  await createProfile(page, 'Hari', PIN_A);
  await answerInterviewFor(page, 'per_fixture_two_hari');
  await openAlerts(page);
  const ids = await alertIds(page);
  for (const wanted of ['alert-opp_fixture_two_h-closes', 'alert-opp_fixture_two_k-closes', 'alert-opp_fixture_two_i-opens']) {
    expect(ids, wanted).toContain(wanted);
  }
  await expect(alertItem(page, 'two_k', 'closes')).toContainText(sentence('ui.alert_closes', { name: nameOf('two_k'), days: '5' }));
  expect(ids.filter((id) => id.startsWith('alert-opp_fixture_two_c-')), 'C is Not eligible for Hari').toEqual([]);
  expect(await unreadCount(page), 'the bell counts the alerts in the list').toBe(ids.length);
});

test('[row 56] tapping an alert marks it read, lowers the count, and that survives a reload with the network off', async ({ context, page }) => {
  await ira(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await openAlerts(page);
  await alertItem(page, 'two_h', 'closes').click();
  await expect(alertItem(page, 'two_h', 'closes')).toHaveAttribute('data-read', 'true');
  await expect(alertItem(page, 'two_i', 'opens')).toHaveAttribute('data-read', 'false');
  expect(await unreadCount(page)).toBe(2);
  await networkOff(context, page);
  await page.reload();
  await unlock(page, 'Ira', PIN_A);
  expect(await unreadCount(page), 'the count after the reload').toBe(2);
  await openAlerts(page);
  await expect(alertItem(page, 'two_h', 'closes')).toHaveAttribute('data-read', 'true');
  await expect(alertItem(page, 'two_c', 'open')).toHaveAttribute('data-read', 'false');
  await expect(alertsPanel(page)).toBeVisible();
});

test('[row 56] the read mark survives a reload with the preview server stopped', async ({ page }) => {
  const server = await startPreview(STOPPED_SERVER_PORT);
  try {
    await page.goto(`${server.url}/`);
    await page.getByTestId('language-en').click();
    await page.getByTestId('region-fixture_district_two').click();
    await createProfile(page, 'Ira', PIN_A);
    await answerInterviewFor(page, 'per_fixture_two_ira');
    await waitForOfflineShell(page);
    await openAlerts(page);
    await alertItem(page, 'two_i', 'opens').click();
    await expect(alertItem(page, 'two_i', 'opens')).toHaveAttribute('data-read', 'true');
    await server.stop();
    await page.reload();
    await unlock(page, 'Ira', PIN_A);
    expect(await unreadCount(page)).toBe(2);
    await openAlerts(page);
    await expect(alertItem(page, 'two_i', 'opens')).toHaveAttribute('data-read', 'true');
  } finally {
    await server.stop();
  }
});
