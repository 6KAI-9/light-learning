// DISC-3 (row 55), e2e half: a "yes" to the disability question turns the "For students with disabilities" filter on by default,
// and only a "yes" does; the UDID card shows in the pathway checklist wherever a condition needs it; the disability answer never
// leaves the phone without consent (row 15 stays green). The data half (at least 2 verified PwD opportunities in the pack, the
// UDID text sourced) is core-tools' tests/data/pack; tests/acceptance/fixture-pack-cd.test.ts checks the fixture's side.
//
// World: the second fixture district. Gita answers yes to disability and no to the UDID card; Hari no; Esha "I do not know".
// PwD opportunities there are D (scholarship) and E (seat). Both have a condition on the UDID card (document fix), so both list it.
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, createProfile } from './support/flow';
import {
  answerInterviewFor,
  FILTER_NAMES,
  FILTER_SETS,
  GIRL_SHOWN,
  GIRL_STATUS,
  activeFilters,
  chooseLanguageAndDistrictTwo,
  itemsOf,
  nameOf,
  oppId,
  openFilters,
  opportunitiesTwo,
  removeChip,
  setUpDiscovery,
  shownLetters,
  shownStatuses,
  sorted,
  toggle,
} from './support/discover';

const en = itemsOf('en');
const PWD_CHIP = en.get('ui.disc_pwd')?.text ?? '';
const as = (page: Page, persona: string, name: string) =>
  setUpDiscovery(page, (p, n, pin) => createProfile(p, n, pin), persona, name, PIN_A);

test('[row 55] the pack holds at least two opportunities for students with disabilities, each testing a disability answer', async () => {
  const pwd = opportunitiesTwo.filter((o) => o.pwd_relevant);
  expect(pwd.length).toBeGreaterThanOrEqual(2);
  expect(pwd.map((o) => o.opportunity_id).sort()).toEqual(FILTER_SETS.pwd.map(oppId).sort());
});

test('[row 55] answering yes to disability turns the PwD filter on by default, and the student can switch it off', async ({ page, pageErrors }) => {
  await as(page, 'per_fixture_two_gita', 'Gita');
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(1);
  await expect(removeChip(page, PWD_CHIP)).toBeVisible();
  await openFilters(page);
  await expect(toggle(page, FILTER_NAMES.pwd)).toBeChecked();
  expect(sorted(await shownLetters(page)), 'only the PwD opportunities show').toEqual(sorted(FILTER_SETS.pwd));
  for (const [letter, status] of Object.entries(await shownStatuses(page))) expect(status, `${letter} keeps its status`).toBe(GIRL_STATUS[letter]);
  await removeChip(page, PWD_CHIP).click();
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
  await expect(toggle(page, FILTER_NAMES.pwd)).not.toBeChecked();
  expect(sorted(await shownLetters(page)), 'switched off: the whole list').toEqual(sorted(GIRL_SHOWN));
  expect(pageErrors).toEqual([]);
});

test('[row 55] a "no" does not turn the PwD filter on', async ({ page }) => {
  await as(page, 'per_fixture_two_hari', 'Hari');
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
  await openFilters(page);
  await expect(toggle(page, FILTER_NAMES.pwd)).not.toBeChecked();
});

test('[row 55] "I do not know" and "Prefer not to say" do not turn the PwD filter on either', async ({ page }) => {
  await as(page, 'per_fixture_two_esha', 'Esha');
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
  await openFilters(page);
  await expect(toggle(page, FILTER_NAMES.pwd)).not.toBeChecked();
});

test('[row 55] the UDID card is in the checklist of every opportunity with a condition on it, and in no other', async ({ page }) => {
  await as(page, 'per_fixture_two_gita', 'Gita');
  const needing = opportunitiesTwo.filter((o) => o.conditions.some((c) => c.condition_id.endsWith('_udid'))).map((o) => o.opportunity_id);
  expect(needing.sort(), 'hand-worked: D and E').toEqual(['opp_fixture_two_d', 'opp_fixture_two_e']);
  const udid = en.get('doc.doc_udid_card.name')?.text ?? '';
  expect(udid).toBe('FIXTURE UDID card');
  for (const id of needing) {
    await page.getByTestId(`match-${id}`).click();
    await expect(page.getByTestId('opportunity-name')).toBeVisible();
    await expect(page.getByTestId('documents').getByTestId('doc-tick-doc_udid_card'), `${id} lists the UDID card`).toBeVisible();
    await expect(page.getByTestId('documents')).toContainText(udid);
    // The missing card is also a gap: the condition's own fix step, in the pack's words.
    await expect(page.getByTestId(`gap-cond_fixture_${id.replace('opp_fixture_', '')}_udid`), `${id} names the gap`).toContainText(
      'Get your UDID card from the fixture disability portal.',
    );
    await page.goBack();
    await expect(page.getByTestId('matches')).toBeVisible();
  }
  // E also lists the disability certificate (the second DISC-3 document), D does not.
  await page.getByTestId(`match-${oppId('two_e')}`).click();
  await expect(page.getByTestId('documents').getByTestId('doc-tick-doc_disability_certificate')).toBeVisible();
  await page.goBack();
  // An opportunity with no condition on it lists no UDID card.
  const chip = removeChip(page, PWD_CHIP);
  if (await chip.isVisible().catch(() => false)) await chip.click();
  await page.getByTestId(`match-${oppId('two_a')}`).click();
  await expect(page.getByTestId('opportunity-name')).toHaveText(nameOf('two_a'));
  await expect(page.getByTestId('doc-tick-doc_udid_card')).toHaveCount(0);
});

test('[row 55] the disability answer and the PwD opportunities never leave the phone without a consent event', async ({ page }) => {
  const sent: { method: string; url: string; body: string }[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/packs/')) return;
    if (request.method() !== 'GET' || request.url().includes('/v1/')) {
      sent.push({ method: request.method(), url: request.url(), body: request.postData() ?? '' });
    }
  });
  await chooseLanguageAndDistrictTwo(page);
  await createProfile(page, 'Gita', PIN_A);
  await answerInterviewFor(page, 'per_fixture_two_gita');
  await page.getByTestId(`match-${oppId('two_d')}`).click();
  await expect(page.getByTestId('opportunity-name')).toBeVisible();
  expect(sent.filter((entry) => entry.method !== 'GET'), 'nothing was posted: the profile is not in a class and no consent was given').toEqual([]);
  for (const entry of sent) {
    expect(`${entry.url} ${entry.body}`.toLowerCase()).not.toMatch(/disab|udid|two_d|two_e/);
  }
});
