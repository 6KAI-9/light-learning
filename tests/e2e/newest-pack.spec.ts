// APP-1, ADR-0031 item 4 (CONTRACTS §3 "Several packs for one district"): when index.json lists two data
// packs for one district, the app loads the one with the highest version, and the region picker shows
// the district once. The v2 pack is a fixture-only copy of v1 served under another ID by this spec
// (same bytes, so every hash checks out); the app is told nothing but what index.json says.
// v1 is listed FIRST, so an app that takes the first match fails this test.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { DISTRICT } from './support/flow';

const DIR = 'tests/fixtures/packs';
const V1 = `${DISTRICT}-v1`;
const V2 = `${DISTRICT}-v2`;
const json = <T>(file: string): T => JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8')) as T;

// The service worker would answer the pack fetches itself, out of reach of page.route, so it is blocked here.
// Pack storage uses the Cache API from the page, so the pack logic under test is unchanged.
test.use({ serviceWorkers: 'block' });

type Entry = { pack_id: string; district: string; version: number; data_packs?: string[]; [key: string]: unknown };

async function serveTwoVersions(page: Page, requested: string[]): Promise<void> {
  const index = json<{ data_packs: Entry[]; language_packs: Entry[] }>('index.json');
  const v1 = index.data_packs.find((entry) => entry.pack_id === V1)!;
  index.data_packs = [v1, { ...v1, pack_id: V2, version: 2 }, ...index.data_packs.filter((entry) => entry.pack_id !== V1)];
  index.language_packs = index.language_packs.map((pack) => ({ ...pack, data_packs: pack.data_packs?.flatMap((id) => (id === V1 ? [V1, V2] : [id])) }));
  await page.route('**/packs/index.json', (route) => route.fulfill({ json: index, headers: { 'cache-control': 'no-store' } }));
  await page.route(`**/packs/${V2}/**`, (route) => {
    const file = new URL(route.request().url()).pathname.split(`/${V2}/`)[1]!;
    requested.push(file);
    if (file !== 'manifest.json') return route.fulfill({ path: `${DIR}/${V1}/${file}` });
    const manifest = json<Record<string, unknown>>(`${V1}/manifest.json`);
    return route.fulfill({ json: { ...manifest, pack_id: V2, version: 2 } });
  });
  await page.route(`**/packs/${V1}/**`, (route) => {
    requested.push(`v1:${new URL(route.request().url()).pathname}`);
    return route.continue();
  });
}

test('[APP-1][ADR-0031] the picker shows a district once and the newer pack for it is the one that loads', async ({ page, pageErrors }) => {
  const requested: string[] = [];
  await serveTwoVersions(page, requested);
  await page.goto('/');
  await page.getByTestId('language-en').click();
  await expect(page.locator(`[data-testid="region-${DISTRICT}"]`)).toHaveCount(1);
  await expect(page.locator('[data-testid^="region-"]')).toHaveCount(2);
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await expect.poll(() => requested.includes('opportunities.json'), { timeout: 30_000 }).toBe(true);
  expect(requested.filter((entry) => entry.startsWith('v1:'))).toEqual([]);
  const cached = await page.evaluate(async () => (await (await caches.open('ll-packs-v1')).keys()).map((request) => new URL(request.url).pathname));
  expect(cached.filter((path) => path.includes('/fixture_district_one-')).length).toBeGreaterThan(0);
  expect(cached.filter((path) => path.includes('/fixture_district_one-')).every((path) => path.includes('-v2/'))).toBe(true);
  expect(pageErrors).toEqual([]);
});
