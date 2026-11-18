// APP-1, row 1, P2 half: once "Ready offline" shows, the student flow needs no network, and an
// interrupted pack download picks up where it stopped.
import type { Page } from '@playwright/test';
import { expect, networkOff, startPreview, test } from './support/harness';
import { DISTRICT, PIN_A, createProfile, match, openMatch, walkAsha } from './support/flow';

const JOURNEY_SERVER_PORT = 4175;
const INTERRUPTED_FILE = '/packs/fixture_district_one-v1/questions.json';

async function chooseUntilReady(page: Page, origin = ''): Promise<void> {
  await page.goto(`${origin}/`);
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
}

async function studentJourney(page: Page): Promise<void> {
  await createProfile(page, 'Asha', PIN_A);
  await expect(page.getByTestId('ready-offline')).toBeVisible();
  await page.getByTestId('start-interview').click();
  await walkAsha(page);
  await expect(page.getByTestId(match('a'))).toHaveAttribute('data-status', 'eligible');
  await openMatch(page, 'a');
  await page.getByTestId('i-applied').click();
  await expect(page.getByTestId('i-applied')).toHaveAttribute('aria-pressed', 'true');
}

async function waitForReadyBadge(page: Page): Promise<void> {
  await page.waitForFunction(async () => {
    const worker = await navigator.serviceWorker.ready;
    return Boolean(worker.active) && navigator.serviceWorker.controller !== null;
  });
}

test('[row 1] after setup, the student journey runs in browser offline mode', async ({ context, page, pageErrors }) => {
  await chooseUntilReady(page);
  await waitForReadyBadge(page);
  await networkOff(context, page);
  await page.reload();
  await expect(page.getByTestId('first-name')).toBeVisible();
  await studentJourney(page);
  expect(pageErrors).toEqual([]);
});

test('[row 1] after setup, the student journey runs with the preview server stopped', async ({ page, pageErrors }) => {
  const server = await startPreview(JOURNEY_SERVER_PORT);
  try {
    await chooseUntilReady(page, server.url);
    await waitForReadyBadge(page);
    await server.stop();
    await page.reload();
    await expect(page.getByTestId('first-name')).toBeVisible();
    await studentJourney(page);
    expect(pageErrors).toEqual([]);
  } finally {
    await server.stop();
  }
});

test('[row 1] an interrupted pack download resumes without fetching finished files again', async ({ context, page }) => {
  const served: string[] = [];
  let interrupted = true;
  await context.route('**/packs/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (interrupted && pathname === INTERRUPTED_FILE) return route.abort('connectionreset');
    const response = await route.fetch();
    if (response.ok() && !pathname.endsWith('/manifest.json') && !pathname.endsWith('/index.json')) served.push(pathname);
    return route.fulfill({ response });
  });

  await page.goto('/');
  await page.getByTestId('language-en').click();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 30_000 });
  const finishedBefore = [...served];
  expect(finishedBefore).not.toContain(INTERRUPTED_FILE);
  expect(finishedBefore.some((file) => file.startsWith('/packs/fixture_district_one-v1/'))).toBe(true);

  interrupted = false;
  served.length = 0;
  await page.reload();
  await page.getByTestId(`region-${DISTRICT}`).click();
  await expect(page.getByTestId('first-name')).toBeVisible();
  expect(served).toContain(INTERRUPTED_FILE);
  expect(served.filter((file) => finishedBefore.includes(file))).toEqual([]);
});
