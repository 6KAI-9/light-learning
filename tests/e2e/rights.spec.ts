// RIGHTS-1 (row 66), e2e half: "Download my data" shows the warning first and asks for the PIN before it gives a file; "Delete profile" asks for
// the PIN (the PIN is the confirmation) and then leaves no trace of the profile in any IndexedDB store (the vault, the picker row, the photo, and every
// other store), while a second student on the same phone is untouched. The erasure event and the server erasing the pseudonymous profile's records are
// not here: CONTRACTS has no delete event or endpoint yet, so that half of row 66 is server's. The printable summary is not tested. Names and ids are in docs/reviews/v3-should-rights.md.
// Asha is the profile: details from sign-up (2009-03, Class 12), the hand-worked interview, "I applied" on A, a photo, parental consent Basic.
import { readFileSync } from 'node:fs';
import type { Download, Page } from '@playwright/test';
import { expect, networkOff, test } from './support/harness';
import { PIN_A, PIN_B, createProfile, enterPin, setUpAsha, unlock } from './support/flow';
import { NAME, storageDump } from './support/auth';
import { solidPng } from './support/png';
import { itemsOf } from './support/discover';

const en = itemsOf('en');
const text = (key: string): string => {
  const item = en.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};
const PHOTO = { name: 'photo.png', mimeType: 'image/png', buffer: solidPng(320, 240, [200, 120, 40]) };
const WRONG_PIN = '9999';

const avatarButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: NAME.avatar }).or(page.getByRole('banner').getByRole('link', { name: NAME.avatar })).first();

async function openProfile(page: Page): Promise<void> {
  await avatarButton(page).click();
  await expect(page.getByTestId('profile-title')).toBeVisible();
}

/** Asha with everything a profile can hold: a photo, an "I applied", a parent's Basic consent; then back on the unlocked home. */
async function fullAsha(page: Page): Promise<void> {
  await setUpAsha(page);
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-matches').click();
  await page.getByTestId('match-opp_fixture_a').click();
  await page.getByTestId('i-applied').click();
  await expect(page.getByTestId('i-applied')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-family').click();
  await page.getByTestId('consent-parent-confirm').check();
  await page.getByTestId('consent-basic').click();
  await expect(page.getByTestId('consent')).toHaveAttribute('data-level', 'basic');
  await openProfile(page);
  await page.getByRole('button', { name: /^edit/i }).click();
  await page.locator('input[type="file"]:not([capture])').first().setInputFiles(PHOTO);
  await page.getByRole('button', { name: /^save/i }).click();
  await expect(page.getByRole('img', { name: /your photo/i })).toBeVisible();
}

/** A second student on the phone, signed up and left on the picker. */
async function addBala(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('new-profile').click();
  await createProfile(page, 'Bala', PIN_B, 'avatar_tree');
}

async function asha(page: Page): Promise<void> {
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await openProfile(page);
}

/** The ids and names of the profiles in the picker store. */
async function profileIds(page: Page): Promise<Record<string, string>> {
  const rows = (await storageDump(page)).stores.profiles as { profile_id: string; first_name: string }[];
  return Object.fromEntries(rows.map((row) => [row.first_name, row.profile_id]));
}

// ---- download -------------------------------------------------------------------------------------------------------

test('[row 66] "Download my data" warns first, asks for the PIN, and gives no file until the PIN is right', async ({ page, pageErrors }) => {
  await fullAsha(page);
  const downloads: Download[] = [];
  page.on('download', (download) => downloads.push(download));
  await page.getByTestId('profile-download').click();
  const panel = page.getByTestId('export-confirm');
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('export-warning')).toHaveText(text('ui.rights_export_warning'));
  await expect(panel).toContainText(text('ui.rights_pin_export'));
  await expect(panel.getByTestId('pin-key-1'), 'the PIN pad is there').toBeVisible();
  expect(downloads, 'no file before the PIN').toHaveLength(0);
  await enterPin(page, WRONG_PIN);
  await expect(page.getByTestId('rights-wrong-pin')).toBeVisible();
  await page.waitForTimeout(500);
  expect(downloads, 'a wrong PIN gives no file').toHaveLength(0);
  await panel.getByTestId('rights-cancel').click();
  await expect(panel).toHaveCount(0);
  expect(downloads, 'cancelling gives no file').toHaveLength(0);
  expect(pageErrors).toEqual([]);
});

test('[row 66] with the right PIN, offline, the file is readable JSON holding the profile, answers, documents, tracker and consent', async ({ context, page }) => {
  await fullAsha(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.getByTestId('profile-download').click();
  const wait = page.waitForEvent('download');
  await enterPin(page, PIN_A);
  const download = await wait;
  expect(download.suggestedFilename()).toBe('light-learning-Asha.json');
  await expect(page.getByTestId('export-done')).toHaveText(text('ui.rights_export_done'));
  const path = await download.path();
  const body = readFileSync(path, 'utf8');
  expect(() => JSON.parse(body), 'readable JSON').not.toThrow();
  expect(body.split('\n').length, 'laid out for a person to read').toBeGreaterThan(10);
  expect(body, 'the first name').toContain('Asha');
  expect(body, 'the details given at sign-up').toMatch(/f_birth_month[\s\S]*2009-03|2009-03[\s\S]*f_birth_month/);
  expect(body).toContain('class_12');
  expect(body, 'an interview answer: the bank account question, hand-worked "no"').toContain('f_fixture_has_bank');
  expect(body, 'the document answer: the mark sheet').toContain('doc_fixture_marksheet');
  expect(body, 'the tracker: "I applied" on A').toContain('opp_fixture_a');
  expect(body, 'the consent level').toContain('basic');
  expect(body, 'never the PIN as a field').not.toMatch(/"pin"/i);
  expect(body, 'no outbox or sync internals').not.toMatch(/outbox|profile_id|sealed/i);
  expect(body, 'never the photo bytes').not.toMatch(/data:image|iVBOR/);
});

// ---- delete ---------------------------------------------------------------------------------------------------------

test('[row 66] "Delete profile" warns and asks for the PIN: a wrong PIN deletes nothing, and cancelling deletes nothing', async ({ page }) => {
  await fullAsha(page);
  await page.getByTestId('profile-delete').click();
  const confirm = page.getByTestId('profile-delete-confirm');
  await expect(confirm.getByTestId('delete-warning')).toContainText(text('ui.profile_delete_warning'));
  await expect(confirm).toContainText(text('ui.rights_pin_delete'));
  await enterPin(page, WRONG_PIN);
  await expect(page.getByTestId('rights-wrong-pin')).toBeVisible();
  expect((await profileIds(page)).Asha, 'the profile is still there after a wrong PIN').toBeTruthy();
  await confirm.getByTestId('rights-cancel').click();
  await expect(confirm).toHaveCount(0);
  expect((await profileIds(page)).Asha, 'and after cancelling').toBeTruthy();
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await expect(page.getByTestId('profile-name')).toHaveText('Asha');
});

test('[row 66] after deletion no store holds any trace of the profile, and the other student is untouched', async ({ context, page }) => {
  await fullAsha(page);
  await addBala(page);
  await asha(page);
  const before = await storageDump(page);
  const ids = await profileIds(page);
  expect(Object.keys(ids).sort(), 'two students on the phone').toEqual(['Asha', 'Bala']);
  const ashaId = ids.Asha!;
  const holders = Object.entries(before.stores).filter(([, rows]) => JSON.stringify(rows).includes(ashaId)).map(([name]) => name);
  expect(holders, 'the profile is in several stores before: picker, vault and photo at least').toEqual(expect.arrayContaining(['profiles', 'vaults', 'photos']));

  await page.getByTestId('profile-delete').click();
  await enterPin(page, PIN_A);
  // The PIN is checked (slowly, on a slow phone) and then everything is deleted in one transaction and the app goes to the start page.
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
  await expect.poll(async () => Object.keys(await profileIds(page)), { message: 'the picker row is gone' }).toEqual(['Bala']);

  const check = async (where: string) => {
    const after = await storageDump(page);
    for (const [name, rows] of Object.entries(after.stores)) {
      const dump = JSON.stringify(rows);
      expect(dump, `${where}: store ${name} has no row of Asha's id`).not.toContain(ashaId);
      expect(dump, `${where}: store ${name} has no "Asha"`).not.toContain('Asha');
    }
    for (const [name, area] of [['localStorage', after.local], ['sessionStorage', after.session]] as const) {
      expect(JSON.stringify(area), `${where}: ${name} has no trace`).not.toContain(ashaId);
      expect(JSON.stringify(area), `${where}: ${name} has no "Asha"`).not.toContain('Asha');
    }
    return after;
  };
  const after = await check('right after');
  // Bala's rows are all still there, the same count in each store that held one.
  const bala = ids.Bala!;
  for (const [name, rows] of Object.entries(before.stores)) {
    const mine = (rows as unknown[]).filter((row) => JSON.stringify(row).includes(bala)).length;
    const left = ((after.stores[name] ?? []) as unknown[]).filter((row) => JSON.stringify(row).includes(bala)).length;
    expect(left, `store ${name}: Bala's rows`).toBe(mine);
  }
  expect(Object.keys(await profileIds(page))).toEqual(['Bala']);

  await networkOff(context, page);
  await page.goto('/');
  await check('after an offline reload');
  await expect(page.getByTestId('profile-Asha')).toHaveCount(0);
  await unlock(page, 'Bala', PIN_B);
  await expect(page.getByTestId('profile-name')).toHaveText('Bala');
});
