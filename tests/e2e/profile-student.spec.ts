// Row 50 (e2e half), PROF-1: the student profile.
//   - the picker shows the avatar even when a photo is set, and a real photo is shown only after the PIN unlocks the vault;
//   - the student can delete the photo at any time and the avatar comes back;
//   - editing a detail (class or stage, birth year) re-runs matching: statuses change at once, with no new interview.
// "The photo is unreadable in storage without the PIN" is the unit half of row 50 (core-engine, app/core/vault).
// Expected statuses are Asha's hand-worked ones (tests/fixtures/src/personas.mjs, from the conditions in opportunities.mjs and
// CONTRACTS 1.4, 1.5 on the demo clock Mon 23 Nov 2026):
//   A  eligible: stage in {11, 12, degree} and marks 60 to 79 meets 60. Stage class_10 fails a rule nothing can change.
//   L  eligible: stage in {12, degree}. Stage class_10 fails it.
//   B  near, one document gap: stage in {10, 11, 12, ITI} passes for class_12 and for class_10.
//   M  eligible: any stage except "not studying".
//   D  near, one wait gap: age 18 or over needed; born 2009-03 she is 17 on the demo day; born 2008-03 she is 18, so D is eligible.
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, match } from './support/flow';
import { NAME, card, chooseMode, chooseWho, setUpAshaV3, storageDump } from './support/auth';
import { solidPng } from './support/png';

const avatarButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: NAME.avatar }).or(page.getByRole('banner').getByRole('link', { name: NAME.avatar })).first();

async function openProfile(page: Page): Promise<void> {
  await avatarButton(page).click();
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(/profile/i);
}

async function startEdit(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^edit/i }).click();
}

const save = (page: Page) => page.getByRole('button', { name: /^save/i });

async function goHome(page: Page): Promise<void> {
  await page.getByRole('banner').getByRole('link', { name: /light learning/i }).click();
  await expect(page.getByTestId('open-matches')).toBeVisible();
}

/** The status shown on a match card, or null when the opportunity is not on the list at all. */
async function statusOf(page: Page, letter: string): Promise<string | null> {
  await expect(page.getByTestId('matches')).toBeVisible();
  const seeAll = page.getByTestId('see-all');
  if (await seeAll.isVisible()) await seeAll.click();
  const cards = page.getByTestId(match(letter));
  return (await cards.count()) === 0 ? null : cards.first().getAttribute('data-status');
}

async function openMatchesFromHome(page: Page): Promise<void> {
  await goHome(page);
  await page.getByTestId('open-matches').click();
}

/** Saves the form with one detail changed, then returns to the match list. */
async function editDetail(page: Page, change: (page: Page) => Promise<unknown>): Promise<void> {
  await openProfile(page);
  await startEdit(page);
  await change(page);
  await save(page).click();
  await openMatchesFromHome(page);
}

const PHOTO = { name: 'photo.png', mimeType: 'image/png', buffer: solidPng(320, 240, [200, 120, 40]) };
const galleryInput = (page: Page) => page.locator('input[type="file"]:not([capture])').first();
const photoImage = (page: Page) => page.getByRole('img', { name: /your photo/i });

async function toPicker(page: Page): Promise<void> {
  await page.goto('/');
  await expect(card(page)).toBeVisible();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
}

test('[row 50] the picker shows the avatar, not the photo, even when a photo is set; the photo shows only after unlocking', async ({ page }) => {
  await setUpAshaV3(page);
  await openProfile(page);
  await startEdit(page);
  await galleryInput(page).setInputFiles(PHOTO);
  await save(page).click();
  await expect(photoImage(page)).toBeVisible();
  expect(await photoImage(page).getAttribute('src')).toMatch(/^(blob:|data:)/);

  await toPicker(page);
  const tile = page.getByTestId('profile-Asha');
  await expect(tile).toBeVisible();
  const pictures = await tile.locator('img, canvas, video').evaluateAll((nodes) => nodes.map((node) => ({ tag: node.tagName.toLowerCase(), src: node.getAttribute('src') ?? '' })));
  expect(pictures.length, 'the tile has its avatar picture').toBe(1);
  expect(pictures[0]?.tag).toBe('img');
  expect(pictures[0]?.src, 'a static avatar file, not the photo').not.toMatch(/^(blob:|data:)/);
  await expect(photoImage(page), 'no photo anywhere on the picker').toHaveCount(0);

  // The plain picker data is unchanged by a photo: the photo is not in it.
  const rows = (await storageDump(page)).stores.profiles as Record<string, unknown>[];
  expect(Object.keys(rows[0] as object).sort()).toEqual(['first_name', 'last_used_at', 'picture', 'profile_id']);

  // The PIN opens the vault, and the photo is there.
  await tile.click();
  for (const digit of PIN_A) await page.getByTestId(`pin-key-${digit}`).click();
  await expect(page.getByTestId('profile-name')).toHaveText('Asha');
  await openProfile(page);
  await expect(photoImage(page)).toBeVisible();
});

test('[row 50] the student can delete the photo at any time, and the avatar comes back', async ({ page }) => {
  await setUpAshaV3(page);
  await openProfile(page);
  await startEdit(page);
  await galleryInput(page).setInputFiles(PHOTO);
  await save(page).click();
  await expect(photoImage(page)).toBeVisible();

  await page.getByRole('button', { name: /delete photo|remove photo/i }).first().click();
  await expect(photoImage(page)).toHaveCount(0);
  // Still gone after the phone locks and the student comes back.
  await toPicker(page);
  await page.getByTestId('profile-Asha').click();
  for (const digit of PIN_A) await page.getByTestId(`pin-key-${digit}`).click();
  await expect(page.getByTestId('profile-name')).toHaveText('Asha');
  await openProfile(page);
  await expect(photoImage(page)).toHaveCount(0);
});

test('[row 50] the profile screen shows the avatar, the details and a progress line such as "4 of 9 steps done"', async ({ page }) => {
  await setUpAshaV3(page);
  await openProfile(page);
  const main = page.getByRole('main');
  await expect(main).toContainText('Asha');
  await expect(main).toContainText(/2009/);
  await expect(main).toContainText(/\d+ of \d+ steps? done/i);
  await expect(main.getByRole('button', { name: /^edit/i })).toBeVisible();
  await expect(main.locator('img:visible, svg:visible').first(), 'the avatar picture').toBeVisible();
});

test('[row 50] editing the class or stage re-runs matching: A and L stop being eligible, B stays near, M stays eligible', async ({ page }) => {
  await setUpAshaV3(page);
  expect(await statusOf(page, 'a')).toBe('eligible');
  expect(await statusOf(page, 'l')).toBe('eligible');
  expect(await statusOf(page, 'b')).toBe('near');
  expect(await statusOf(page, 'm')).toBe('eligible');

  await editDetail(page, (p) => p.getByLabel(/class or stage/i).selectOption('class_10'));
  for (const letter of ['a', 'l']) {
    const status = await statusOf(page, letter);
    expect(status === null || status === 'not_eligible', `${letter.toUpperCase()} is no longer eligible (was ${status})`).toBe(true);
  }
  expect(await statusOf(page, 'b')).toBe('near');
  expect(await statusOf(page, 'm')).toBe('eligible');

  // And back again: the old statuses return.
  await editDetail(page, (p) => p.getByLabel(/class or stage/i).selectOption('class_12'));
  expect(await statusOf(page, 'a')).toBe('eligible');
  expect(await statusOf(page, 'l')).toBe('eligible');
});

test('[row 50] editing the birth year re-runs matching: D, a wait for age 18, becomes eligible when she is 18 on the demo day', async ({ page }) => {
  await setUpAshaV3(page);
  expect(await statusOf(page, 'd')).toBe('near');

  await editDetail(page, (p) => p.getByLabel(/birth year/i).selectOption('2008'));
  expect(await statusOf(page, 'd')).toBe('eligible');
  expect(await statusOf(page, 'a'), 'a detail D does not depend on leaves A alone').toBe('eligible');

  await editDetail(page, (p) => p.getByLabel(/birth year/i).selectOption('2009'));
  expect(await statusOf(page, 'd')).toBe('near');
});

test('[row 50] an edit is kept when the phone is locked and opened again', async ({ page }) => {
  await setUpAshaV3(page);
  await editDetail(page, (p) => p.getByLabel(/class or stage/i).selectOption('class_10'));
  await toPicker(page);
  await page.getByTestId('profile-Asha').click();
  for (const digit of PIN_A) await page.getByTestId(`pin-key-${digit}`).click();
  await expect(page.getByTestId('profile-name')).toHaveText('Asha');
  await page.getByTestId('open-matches').click();
  const status = await statusOf(page, 'a');
  expect(status === null || status === 'not_eligible', `A is still not eligible after unlocking again (was ${status})`).toBe(true);
});
