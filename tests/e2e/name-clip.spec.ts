// PRO-3 (row 38): the student records their own name once, 3 seconds at most. It is stored encrypted
// (PRO-2: its own small record under the PIN key, kind `name_clip`) and it opens the family summary;
// without it the voice says the typed name.
// The browser's fake microphone supplies the sound. Hooks proposed to app, all on the family screen:
//   record-name       starts the recording (it stops by itself at 3 s)
//   name-clip         present when the student has a clip: data-state="recorded", data-ms=<length>
//   play-name-clip    plays the clip
//   delete-name-clip  removes it
import { expect, test } from './support/harness';
import { playedClips, spokenLines, spyOnVoice } from './support/flow';
import { openFamilyOffline } from './support/family';

test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
});

const MAX_MS = 3000;

async function record(page: import('@playwright/test').Page): Promise<void> {
  await page.getByTestId('record-name').click();
  await expect(page.getByTestId('name-clip')).toHaveAttribute('data-state', 'recorded', { timeout: 8000 });
}

test('[row 38] a recorded name stops by itself at 3 seconds and is kept', async ({ context, page }) => {
  await openFamilyOffline(context, page);
  await expect(page.getByTestId('name-clip')).toHaveCount(0);
  const started = Date.now();
  await record(page);
  const length = Number(await page.getByTestId('name-clip').getAttribute('data-ms'));
  expect(length).toBeGreaterThan(0);
  expect(length).toBeLessThanOrEqual(MAX_MS);
  // Nobody tapped stop, so the recorder ended it, no later than 3 s plus start-up and the slowed CPU.
  expect(Date.now() - started).toBeLessThan(MAX_MS + 3000);
});

test('[row 38] the clip is stored encrypted: no audio in readable form, and a record of its own', async ({ context, page }) => {
  await openFamilyOffline(context, page);
  await record(page);
  const stored = await page.evaluate(async () => {
    const bytesOf = (value: unknown): number[] => {
      if (value instanceof ArrayBuffer) return Array.from(new Uint8Array(value));
      if (ArrayBuffer.isView(value)) return Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      if (Array.isArray(value)) return value.flatMap(bytesOf);
      if (value && typeof value === 'object') return Object.values(value).flatMap(bytesOf);
      return [];
    };
    const text = (value: unknown): string => JSON.stringify(value, (_k, v) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? '' : v));
    const seen: { store: string; kind: string; bytes: number[]; text: string }[] = [];
    for (const info of await indexedDB.databases()) {
      if (!info.name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(info.name as string);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      for (const store of Array.from(db.objectStoreNames)) {
        const rows = await new Promise<unknown[]>((resolve, reject) => {
          const all = db.transaction(store).objectStore(store).getAll();
          all.onsuccess = () => resolve(all.result as unknown[]);
          all.onerror = () => reject(all.error);
        });
        for (const row of rows) seen.push({ store, kind: String((row as { kind?: unknown }).kind ?? ''), bytes: bytesOf(row).slice(0, 4096), text: text(row) });
      }
      db.close();
    }
    return seen;
  });
  // A recording container starts with a known header: WebM/Matroska 1A 45 DF A3, Ogg "OggS", WAV "RIFF".
  const headers = [[0x1a, 0x45, 0xdf, 0xa3], [0x4f, 0x67, 0x67, 0x53], [0x52, 0x49, 0x46, 0x46]];
  const hasHeader = (bytes: number[]) => headers.some((header) => bytes.some((_, at) => header.every((value, k) => bytes[at + k] === value)));
  for (const row of stored) expect(hasHeader(row.bytes), `${row.store} holds readable audio`).toBe(false);
  // Its own small encrypted record, not folded into the main state block (PRO-2).
  expect(stored.some((row) => row.kind === 'name_clip' || row.text.includes('name_clip'))).toBe(true);
});

test('[row 38] with a recording, the family summary starts with it; without one the voice says the typed name', async ({ context, page }) => {
  await spyOnVoice(page);
  await openFamilyOffline(context, page);
  // Without a clip: the voice says the typed name in the opening sentence.
  await page.getByTestId('family-play').click();
  await expect.poll(async () => (await spokenLines(page)).some((line) => line.includes('Asha'))).toBe(true);
  expect(await playedClips(page)).toEqual([]);
  await expect(page.getByTestId('family-play')).toBeEnabled();

  await record(page);
  const spokenBefore = (await spokenLines(page)).length;
  const clipsBefore = (await playedClips(page)).length;
  await page.getByTestId('family-play').click();
  // The recording plays first, and nothing is spoken before it.
  await expect.poll(async () => (await playedClips(page)).length).toBeGreaterThan(clipsBefore);
  const played = (await playedClips(page)).slice(clipsBefore);
  expect(played[0]).toMatch(/^(blob|data):/);
  expect((await spokenLines(page)).length).toBe(spokenBefore);
  // Then the summary carries on with whole sentences.
  await expect.poll(async () => (await spokenLines(page)).length, { timeout: 15_000 }).toBeGreaterThan(spokenBefore);
});

test('[row 38] the clip survives a lock and unlock, and is gone when the student deletes it', async ({ context, page }) => {
  await openFamilyOffline(context, page);
  await record(page);
  await page.goto('/');
  await page.getByTestId('profile-Asha').click();
  for (const digit of '1234') await page.getByTestId(`pin-key-${digit}`).click();
  await page.getByTestId('open-family').click();
  await expect(page.getByTestId('name-clip')).toHaveAttribute('data-state', 'recorded');
  await page.getByTestId('delete-name-clip').click();
  await expect(page.getByTestId('name-clip')).toHaveCount(0);
  // Gone from storage too, not only from the screen: after a lock and unlock it is still gone.
  await page.goto('/');
  await page.getByTestId('profile-Asha').click();
  for (const digit of '1234') await page.getByTestId(`pin-key-${digit}`).click();
  await page.getByTestId('open-family').click();
  await expect(page.getByTestId('record-name')).toBeVisible();
  await expect(page.getByTestId('name-clip')).toHaveCount(0);
});
