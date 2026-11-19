// P7 stress on storage (ROADMAP section 15, P7): a write cut off half way, storage cleared under the
// app, and a full phone. Rows 25 (APP-2: nothing saved is lost), 28 (DEM-3: a recoverable error, never
// a blank screen, logged locally) and 1 (APP-1: the shell and packs are on the phone).
// IndexedDB commits a transaction whole or not at all, so "killed mid-write" is made by aborting the
// transaction of a write before it commits, which is what a kill leaves behind.
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { DISTRICT, PIN_A, PIN_B, ashaWalk, chooseLanguageAndRegion, createProfile, enterPin, nextScreen, question, tapAnswer, unlock, walkAsha } from './support/flow';

/** From now on, any IndexedDB write the page makes while `window.__cutWrites` is true is rolled back. */
async function cutWritesOnDemand(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const win = window as unknown as { __cutWrites: boolean };
    win.__cutWrites = false;
    for (const method of ['put', 'add'] as const) {
      const real = IDBObjectStore.prototype[method];
      IDBObjectStore.prototype[method] = function cut(this: IDBObjectStore, ...args: [unknown, IDBValidKey?]) {
        const request = real.apply(this, args);
        if (win.__cutWrites) this.transaction.abort();
        return request;
      };
    }
  });
}
/** Continues Asha's hand-worked walk from step `from` (the screen for that step is already showing or next). */
async function walkAshaFrom(page: Page, from: number): Promise<void> {
  let screen: string | null = null;
  for (const step of ashaWalk.slice(from)) {
    screen = await nextScreen(page, screen);
    if (step.type === 'question' && step.question_id && step.answer) await tapAnswer(page, question(step.question_id), step.answer);
    else if (step.type === 'interest_cards' || step.type === 'why_we_ask') await page.getByTestId('next').click();
  }
}

const cutWrites = (page: Page, on: boolean) => page.evaluate((value) => ((window as unknown as { __cutWrites: boolean }).__cutWrites = value), on);

async function offlineWithProfile(context: BrowserContext, page: Page, name = 'Asha', pin = PIN_A): Promise<void> {
  await chooseLanguageAndRegion(page);
  await waitForOfflineShell(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await createProfile(page, name, pin);
}

test('[row 25] a write cut off before it commits leaves the earlier answers, and the app carries on after a reload', async ({ context, page }) => {
  await cutWritesOnDemand(page);
  await offlineWithProfile(context, page);
  await page.getByTestId('start-interview').click();
  await walkAsha(page, 3);
  const fourth = ashaWalk[3]?.question_id ?? '';
  await nextScreen(page, `question:${ashaWalk[2]?.question_id}`);
  await expect(page.getByTestId('question')).toHaveAttribute('data-question', fourth);

  // The fourth answer's write is cut off before it commits.
  await cutWrites(page, true);
  const step = ashaWalk[3];
  if (!step?.question_id || !step.answer) throw new Error('no fourth answer');
  await tapAnswer(page, question(step.question_id), step.answer);
  // The student sees no blank screen, whatever the app made of the failed save.
  await expect(page.getByTestId('app-shell')).toBeVisible();
  await expect(page.locator('body')).not.toBeEmpty();

  await page.goto('/');
  await cutWrites(page, false);
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  // Nothing half written. The three saved answers are all there (the engine asks the fourth question
  // next, as in the hand-worked walk) and the cut-off fourth answer is asked again, not invented.
  await expect(page.getByTestId('question')).toHaveAttribute('data-question', fourth);
  // And the interview can be finished from here with the same hand-worked answers.
  await walkAshaFrom(page, 3);
  await expect(page.getByTestId('matches')).toBeVisible();
});

test('[row 25] a vault record cut off half way is refused as a wrong profile state, not a crash, and other students are unaffected', async ({ context, page, pageErrors }) => {
  await offlineWithProfile(context, page, 'Asha', PIN_A);
  await page.goto('/');
  await page.getByTestId('new-profile').click();
  await createProfile(page, 'Bala', PIN_B, 'avatar_tree');
  await page.goto('/');
  // Cut Asha's sealed record to half its length, as a write killed part way through a non-atomic save would.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('light-learning');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction(['profiles', 'vaults'], 'readwrite');
    const profiles = await new Promise<{ profile_id: string; first_name: string }[]>((resolve) => {
      const all = tx.objectStore('profiles').getAll();
      all.onsuccess = () => resolve(all.result as { profile_id: string; first_name: string }[]);
    });
    const asha = profiles.find((row) => row.first_name === 'Asha');
    const vaults = tx.objectStore('vaults');
    const row = await new Promise<{ profile_id: string; sealed: Record<string, unknown> }>((resolve) => {
      const get = vaults.get(asha?.profile_id ?? '');
      get.onsuccess = () => resolve(get.result as { profile_id: string; sealed: Record<string, unknown> });
    });
    for (const [key, value] of Object.entries(row.sealed)) {
      if (value instanceof ArrayBuffer) row.sealed[key] = value.slice(0, Math.floor(value.byteLength / 2));
      else if (ArrayBuffer.isView(value)) row.sealed[key] = new Uint8Array(value.buffer, value.byteOffset, Math.floor(value.byteLength / 2));
    }
    vaults.put(row);
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  });
  await page.reload();
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
  await page.getByTestId('profile-Asha').click();
  await enterPin(page, PIN_A);
  // Not signed in, not a blank page; the app still answers.
  await expect(page.getByTestId('profile-name')).toHaveCount(0);
  await expect(page.getByTestId('app-shell')).toBeVisible();
  await expect(page.locator('body')).not.toBeEmpty();
  expect(pageErrors).toEqual([]);
  // Bala is untouched.
  await page.goto('/');
  await unlock(page, 'Bala', PIN_B);
});

test('[row 1] with the profile data cleared but the app files kept, the app starts again offline from the first screen', async ({ context, page, pageErrors }) => {
  await offlineWithProfile(context, page);
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    for (const info of await indexedDB.databases()) if (info.name) indexedDB.deleteDatabase(info.name);
  });
  await page.reload();
  // No profile, no saved language: first run again. The packs are still on the phone, so it works with no network.
  await expect(page.getByTestId('language-en')).toBeVisible();
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.getByTestId('profile-Asha')).toHaveCount(0);
  await createProfile(page, 'Asha', PIN_A);
  expect(pageErrors).toEqual([]);
});

test('[row 1] with everything cleared, online, the app comes back to the first screen with no crash', async ({ context, page, pageErrors }) => {
  await chooseLanguageAndRegion(page);
  await waitForOfflineShell(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.evaluate(async () => {
    localStorage.clear();
    for (const info of await indexedDB.databases()) if (info.name) indexedDB.deleteDatabase(info.name);
    for (const key of await caches.keys()) await caches.delete(key);
    for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
  });
  await context.clearCookies();
  await page.reload();
  await expect(page.getByTestId('language-en')).toBeVisible();
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  expect(pageErrors).toEqual([]);
});

for (const [when, blocked] of [
  ['at start-up, when the first pack index is stored', '/packs/index.json'],
  ['while the district pack downloads after the student chose a region', '/packs/fixture_district_one-v1/'],
] as const) {
  test(`[row 28] a full phone ${when} gives a recoverable error, and trying again works once there is room`, async ({ page, pageErrors }) => {
    // The browser's cache refuses the writes it is told to, as it does when the storage quota is used up.
    await page.addInitScript((needle) => {
      const win = window as unknown as { __full: boolean };
      win.__full = true;
      const real = Cache.prototype.put;
      Cache.prototype.put = function full(this: Cache, request: RequestInfo | URL, response: Response) {
        const url = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
        if (win.__full && url.includes(needle)) return Promise.reject(new DOMException('The quota has been exceeded.', 'QuotaExceededError'));
        return real.call(this, request, response);
      };
    }, blocked);
    await page.goto('/');
    if (blocked.endsWith('index.json')) {
      await expect(page.getByRole('alert')).toBeVisible();
    } else {
      await page.getByTestId('language-en').click();
      await page.getByTestId(`region-${DISTRICT}`).click();
      await expect(page.getByRole('alert')).toBeVisible();
    }
    // Not a blank page: the words are on screen and there is a way to go on.
    await expect(page.locator('body')).not.toBeEmpty();
    await expect(page.getByRole('button').first()).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __full: boolean }).__full = false));
    if (blocked.endsWith('index.json')) {
      await page.getByRole('button', { name: 'Try again' }).click();
      await page.getByTestId('language-en').click();
    } else {
      await page.getByTestId(`region-${DISTRICT}`).click();
    }
    if (blocked.endsWith('index.json')) await page.getByTestId(`region-${DISTRICT}`).click();
    await expect(page.getByTestId('first-name')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}
