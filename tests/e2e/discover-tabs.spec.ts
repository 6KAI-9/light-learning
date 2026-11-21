// DISC-1 (row 53), e2e half: the Discover screen has a tab for each of the seven categories plus "For you"; each tab shows counts
// by status; a tab whose category has no verified opportunity says "Nothing verified here yet" instead of vanishing; switching
// tabs never changes a status. The "exactly one category, and the build fails on a missing or unknown one" half is core-tools'
// (tests/data/pack); tests/acceptance/fixture-pack-cd.test.ts checks the fixture pack's own side of it.
//
// World: the second fixture district, student Ira (final year, a girl, prefers not to say about disability, no UDID card). Her
// results are hand-worked in tests/fixtures/src/personas.mjs (two_ira) and checked by the oracle in tests/acceptance. The tab
// counts and members below are worked by hand in tests/e2e/support/discover.ts (GIRL_TAB_COUNTS, TAB_TYPES).
import { expect, networkOff, test } from './support/harness';
import { PIN_A, createProfile } from './support/flow';
import {
  GIRL_SEE_ALL,
  GIRL_TAB_COUNTS,
  GIRL_SHOWN,
  GIRL_STATUS,
  TAB_TYPES,
  cardsOnScreen,
  itemsOf,
  oppId,
  setUpDiscovery,
  shownLetters,
  shownStatuses,
  sorted,
  tabNamed,
  tablist,
} from './support/discover';
import type { Page } from '@playwright/test';

const en = itemsOf('en');
const label = (key: string): string => {
  const item = en.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tabFor = (page: Page, key: string) => tabNamed(page, new RegExp(`^${escape(label(key))}`, 'i'));

const ira = (page: Page) => setUpDiscovery(page, (p, name, pin) => createProfile(p, name, pin), 'per_fixture_two_ira', 'Ira', PIN_A);

test('[row 53] the tab row has "For you" and the seven categories, in a tablist, with "For you" selected first', async ({ page, pageErrors }) => {
  await ira(page);
  await expect(tablist(page)).toBeVisible();
  const names = await tablist(page).getByRole('tab').evaluateAll((nodes) => nodes.map((n) => (n.textContent ?? '').trim()));
  expect(names).toHaveLength(8);
  for (const tab of TAB_TYPES) {
    await expect(tabFor(page, tab.key), tab.key).toBeVisible();
    expect(names.some((name) => name.toLowerCase().startsWith(label(tab.key).toLowerCase())), `${tab.key} is one of the tab names`).toBe(true);
  }
  await expect(tabFor(page, 'ui.cat_for_you')).toHaveAttribute('aria-selected', 'true');
  expect(sorted(await shownLetters(page))).toEqual(sorted(GIRL_SHOWN));
  expect(pageErrors).toEqual([]);
});

test('[row 53] each tab shows its counts by status: eligible, near and need info', async ({ page }) => {
  await ira(page);
  for (const tab of TAB_TYPES) {
    const [eligible, near, needInfo] = GIRL_TAB_COUNTS[tab.key] ?? [-1, -1, -1];
    const control = tabFor(page, tab.key);
    await expect(control, `${tab.key} eligible`).toHaveAttribute('data-eligible', String(eligible));
    await expect(control, `${tab.key} near`).toHaveAttribute('data-near', String(near));
    await expect(control, `${tab.key} need info`).toHaveAttribute('data-need-info', String(needInfo));
    // The counts are also in the tab's text, so a student sees them: "{eligible} eligible, {near} near, {need_info} need info".
    const text = (await control.textContent()) ?? '';
    const wanted = label('ui.disc_tab_counts').replace('{eligible}', String(eligible)).replace('{near}', String(near)).replace('{need_info}', String(needInfo));
    expect(text.toLowerCase(), `${tab.key} shows its counts`).toContain(wanted.toLowerCase());
  }
});

test('[row 53] a tab lists the opportunities of its category, and every shown opportunity is in exactly one category tab', async ({ page }) => {
  await ira(page);
  const seen: string[] = [];
  for (const tab of TAB_TYPES.filter((t) => t.key !== 'ui.cat_for_you')) {
    await tabFor(page, tab.key).click();
    await expect(tabFor(page, tab.key)).toHaveAttribute('aria-selected', 'true');
    const wanted = tab.members.filter((letter) => GIRL_SHOWN.includes(letter));
    expect(sorted(await shownLetters(page)), `${tab.key} lists`).toEqual(sorted(wanted));
    seen.push(...wanted);
  }
  expect(sorted(seen), 'the category tabs together hold every shown opportunity once').toEqual(sorted(GIRL_SHOWN));
});

test('[row 53] a category with no verified opportunity says "Nothing verified here yet", and the other tabs do not', async ({ page }) => {
  await ira(page);
  const message = label('ui.disc_nothing_verified');
  for (const key of ['ui.cat_courses', 'ui.cat_certifications']) {
    await expect(tabFor(page, key), `${key} is still there`).toBeVisible();
    await tabFor(page, key).click();
    await expect(page.getByText(message, { exact: false }), `${key} says so`).toBeVisible();
    await expect(cardsOnScreen(page), `${key} shows no card`).toHaveCount(0);
  }
  for (const key of ['ui.cat_scholarships', 'ui.cat_exams', 'ui.cat_admissions', 'ui.cat_apprenticeships', 'ui.cat_internships', 'ui.cat_for_you']) {
    await tabFor(page, key).click();
    await expect(page.getByText(message, { exact: false }), `${key} does not say it`).toHaveCount(0);
  }
});

test('[row 53] switching tabs never changes a status, with the network off', async ({ context, page }) => {
  await ira(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const everySeen: Record<string, Set<string>> = {};
  const note = async () => {
    for (const [letter, status] of Object.entries(await shownStatuses(page))) (everySeen[letter] ??= new Set()).add(status);
  };
  for (const tab of [...TAB_TYPES, ...TAB_TYPES.slice().reverse()]) {
    await tabFor(page, tab.key).click();
    await note();
    for (const [letter, status] of Object.entries(await shownStatuses(page))) {
      expect(status, `${letter} on ${tab.key}`).toBe(GIRL_STATUS[letter]);
    }
  }
  // Every card carried one status the whole time, and it is the hand-worked one.
  for (const [letter, statuses] of Object.entries(everySeen)) expect([...statuses], letter).toEqual([GIRL_STATUS[letter]]);
  // "See all" is the same set on every tab it appears on: the Not eligible ones keep their status too.
  await tabFor(page, 'ui.cat_for_you').click();
  const seeAll = page.getByTestId('see-all');
  if (await seeAll.isVisible().catch(() => false)) {
    await seeAll.click();
    for (const letter of GIRL_SEE_ALL) {
      await expect(page.getByTestId(`match-${oppId(letter)}`)).toHaveAttribute('data-status', 'not_eligible');
    }
  }
  expect(requests.filter((url) => url.includes('/v1/')), 'no server call while switching tabs').toEqual([]);
});
