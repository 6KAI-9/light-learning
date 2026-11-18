// PRO-1, PRO-2, row 2: two students share a phone, and neither can read the other's data.
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, PIN_B, chooseLanguageAndRegion, createProfile, enterPin, unlock, walkAsha } from './support/flow';

const PLAINTEXT_MARKERS = [
  'class_12',
  'f_education_stage',
  'f_gender',
  'f_birth_month',
  '2009-03',
  'opp_fixture_',
  'cond_fixture_',
  'need_info',
  'not_eligible',
  'interest_step_done',
];

/** Everything the app keeps in page storage, with binary data read byte for byte. */
function dumpStorage(page: Page) {
  return page.evaluate(async () => {
    const readable = (value: unknown): unknown => {
      if (value instanceof ArrayBuffer) return String.fromCharCode(...new Uint8Array(value));
      if (ArrayBuffer.isView(value)) return String.fromCharCode(...new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      if (Array.isArray(value)) return value.map(readable);
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, readable(v)]));
      return value;
    };
    const stores: Record<string, unknown[]> = {};
    for (const info of await indexedDB.databases()) {
      if (!info.name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(info.name as string);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      for (const name of Array.from(db.objectStoreNames)) {
        stores[name] = await new Promise<unknown[]>((resolve, reject) => {
          const all = db.transaction(name).objectStore(name).getAll();
          all.onsuccess = () => resolve((all.result as unknown[]).map(readable));
          all.onerror = () => reject(all.error);
        });
      }
      db.close();
    }
    return { stores, local: { ...localStorage }, session: { ...sessionStorage } };
  });
}

async function twoStudents(page: Page): Promise<void> {
  await chooseLanguageAndRegion(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
  await page.goto('/');
  await page.getByTestId('new-profile').click();
  await createProfile(page, 'Bala', PIN_B, 'avatar_tree');
  await page.goto('/');
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
}

test("[row 2] the second student cannot open the first student's profile without her PIN", async ({ page, pageErrors }) => {
  await twoStudents(page);
  await expect(page.getByTestId('profile-Bala')).toBeVisible();

  await page.getByTestId('profile-Asha').click();
  await enterPin(page, PIN_B);
  await expect(page.getByTestId('wrong-pin')).toBeVisible();
  await expect(page.getByTestId('profile-name')).toHaveCount(0);
  await expect(page.getByTestId('matches')).toHaveCount(0);

  await page.getByTestId('unlock-cancel').click();
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-matches').click();
  await expect(page.getByTestId('matches')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('[row 2] storage holds no answer, result or progress in readable form', async ({ page }) => {
  await twoStudents(page);
  const dump = await dumpStorage(page);
  const text = JSON.stringify(dump);
  for (const marker of PLAINTEXT_MARKERS) expect(text, marker).not.toContain(marker);
});

test('[row 2] the profile picker stores only ID, first name, picture and last-used time', async ({ page }) => {
  await twoStudents(page);
  const { stores } = await dumpStorage(page);
  const rows = stores.profiles as Record<string, unknown>[];
  expect(rows.map((row) => row.first_name).sort()).toEqual(['Asha', 'Bala']);
  for (const row of rows) expect(Object.keys(row).sort()).toEqual(['first_name', 'last_used_at', 'picture', 'profile_id']);
});
