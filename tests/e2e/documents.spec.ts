// DOCS-1 (row 61), e2e half: the "My documents" screen lists the documents of the student's Eligible and Near matches, with who needs
// each, whether the student has it, and a "Biggest unlock" card; telling the app you have a document re-runs matching at once; the
// document answers stay in the vault and never reach the network without consent. The property that the card's count equals a fresh
// engine run for every persona is tests/acceptance/doc-wallet.test.ts. Names and ids are listed in docs/reviews/v3-should-docs.md.
//
// HAND-WORKING (fixture district one, Asha: Class 12, no bank account, no mark sheet; statuses in tests/fixtures/src/personas.mjs):
//   Eligible or Near for her: A, I, L, M, N, P, Q, R eligible; B, C, D, O near. Their documents: the identity card (all twelve), the
//   photograph (A), the mark sheet (B only: E is Not eligible for her), the income certificate (L). So four documents.
//   The mark sheet is her one missing document that moves anything: B needs only it, so "have" makes B Eligible; E had three gaps (bank, exam, mark sheet),
//   which was Not eligible, and now has two: Near, never Eligible. So the card says the mark sheet, 1. After "have", no other missing document moves anything, so the card goes.
// Second district, Gita (a girl with a disability and no UDID card): PwD scholarship D and PwD seat E each have only the UDID card as a
//   gap, so the card says the UDID card, 2, and "have" makes both Eligible.
import type { BrowserContext, Page, Request } from '@playwright/test';
import { expect, networkOff, test } from './support/harness';
import { PIN_A, createProfile, setUpAsha, unlock } from './support/flow';
import { chooseLanguageAndDistrictTwo, itemsOf, oppId, setUpDiscovery } from './support/discover';

const en = itemsOf('en');
const text = (key: string): string => {
  const item = en.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};
const biggestSentence = (documentKey: string, count: number): string =>
  text('ui.docs_biggest').replace('{document}', text(`doc.${documentKey}.name`)).replace('{count}', String(count));
const neededSentence = (count: number): string => text('ui.docs_needed_by').replace('{count}', String(count));

const ASHA_DOCUMENTS = ['doc_fixture_id', 'doc_fixture_photo', 'doc_fixture_marksheet', 'doc_fixture_income_certificate'];

const doc = (page: Page, id: string) => page.getByTestId(`doc-${id}`);
const have = (page: Page, id: string) => doc(page, id).getByRole('button', { name: text('ui.docs_have'), exact: true });
const dontHave = (page: Page, id: string) => doc(page, id).getByRole('button', { name: text('ui.docs_dont_have'), exact: true });

async function openDocuments(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await unlock(page, name, PIN_A);
  await page.getByTestId('open-documents').click();
  await expect(page.getByRole('heading', { level: 1, name: text('ui.docs_title') })).toBeVisible();
}

async function statusOf(page: Page, name: string, letterId: string): Promise<string | null> {
  await page.goto('/');
  await unlock(page, name, PIN_A);
  await page.getByTestId('open-matches').click();
  return page.getByTestId(`match-${letterId}`).getAttribute('data-status');
}

test('[row 61] the wallet lists the documents of the Eligible and Near matches, with who needs each, and the biggest unlock', async ({ page, pageErrors }) => {
  await setUpAsha(page);
  await openDocuments(page, 'Asha');
  const listed = await page.getByTestId('docs-list').locator(':scope > li').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')?.replace(/^doc-/, '') ?? ''));
  expect([...listed].sort()).toEqual([...ASHA_DOCUMENTS].sort());
  const counts: Record<string, string> = { doc_fixture_id: '12', doc_fixture_photo: '1', doc_fixture_marksheet: '1', doc_fixture_income_certificate: '1' };
  for (const id of ASHA_DOCUMENTS) {
    await expect(doc(page, id), id).toHaveAttribute('data-needed-by', counts[id]!);
    await expect(doc(page, id)).toContainText(text(`doc.${id}.name`));
    await expect(doc(page, id)).toContainText(text(`doc.${id}.where`));
    await expect(doc(page, id)).toContainText(neededSentence(Number(counts[id])));
  }
  // She answered "no" to the mark sheet in the interview; nothing else was asked.
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'no');
  for (const id of ['doc_fixture_id', 'doc_fixture_photo', 'doc_fixture_income_certificate']) await expect(doc(page, id)).toHaveAttribute('data-have', 'unknown');
  const card = page.getByTestId('biggest-unlock');
  await expect(card).toHaveAttribute('data-document', 'doc_fixture_marksheet');
  await expect(card).toHaveAttribute('data-count', '1');
  await expect(card).toContainText(biggestSentence('doc_fixture_marksheet', 1));
  expect(pageErrors).toEqual([]);
});

test('[row 61] saying "I have it" re-runs matching at once: the mark sheet makes B Eligible and the card goes; "I do not have it" brings it back', async ({ page }) => {
  await setUpAsha(page);
  await openDocuments(page, 'Asha');
  await have(page, 'doc_fixture_marksheet').click();
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
  await expect(have(page, 'doc_fixture_marksheet')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('biggest-unlock'), 'no other missing document moves anything').toHaveCount(0);
  expect(await statusOf(page, 'Asha', 'opp_fixture_b'), 'B was Near, needing only the mark sheet').toBe('eligible');
  expect(await statusOf(page, 'Asha', 'opp_fixture_e'), 'E had three gaps (bank, exam, mark sheet), now two: Near, not Eligible').toBe('near');

  await openDocuments(page, 'Asha');
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
  await dontHave(page, 'doc_fixture_marksheet').click();
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'no');
  await expect(page.getByTestId('biggest-unlock')).toHaveAttribute('data-document', 'doc_fixture_marksheet');
  expect(await statusOf(page, 'Asha', 'opp_fixture_b')).toBe('near');
});

test('[row 61] the answer is kept on the phone: after an offline reload the mark sheet is still "have"', async ({ context, page }) => {
  await setUpAsha(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await openDocuments(page, 'Asha');
  await have(page, 'doc_fixture_marksheet').click();
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
  await networkOff(context, page);
  await page.reload();
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-documents').click();
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
  await expect(page.getByTestId('biggest-unlock')).toHaveCount(0);
});

test('[row 61] one document can unlock several opportunities: the UDID card moves PwD scholarship D and PwD seat E', async ({ page }) => {
  await setUpDiscovery(page, (p, name, pin) => createProfile(p, name, pin), 'per_fixture_two_gita', 'Gita', PIN_A);
  await openDocuments(page, 'Gita');
  const card = page.getByTestId('biggest-unlock');
  await expect(card).toHaveAttribute('data-document', 'doc_udid_card');
  await expect(card).toHaveAttribute('data-count', '2');
  await expect(card).toContainText(biggestSentence('doc_udid_card', 2));
  await expect(doc(page, 'doc_udid_card')).toHaveAttribute('data-needed-by', '2');
  await expect(doc(page, 'doc_udid_card')).toHaveAttribute('data-have', 'no');
  await have(page, 'doc_udid_card').click();
  await expect(page.getByTestId('biggest-unlock')).toHaveCount(0);
  await page.goto('/');
  await unlock(page, 'Gita', PIN_A);
  await page.getByTestId('open-matches').click();
  // Gita's disability answer is yes, so the PwD filter is on and shows exactly D and E (support/discover.ts).
  for (const letter of ['two_d', 'two_e']) await expect(page.getByTestId(`match-${oppId(letter)}`), letter).toHaveAttribute('data-status', 'eligible');
});

test('[row 61] with no Eligible or Near match the wallet says so and shows no card', async ({ page }) => {
  // The second district: no rule there depends on the stage or the birth month given at sign-up, so "I do not know" to every question
  // leaves every group unknown.
  await chooseLanguageAndDistrictTwo(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  // "I do not know" to everything: every group is unknown, so every opportunity is Need info and none is Eligible or Near.
  for (let guard = 0; guard < 40 && !(await page.getByTestId('matches').isVisible()); guard += 1) {
    const dontKnow = page.getByTestId('answer-dont-know');
    if (await dontKnow.isVisible()) await dontKnow.click();
    else await page.getByTestId('next').click();
  }
  await expect(page.getByTestId('matches')).toBeVisible();
  await openDocuments(page, 'Asha');
  await expect(page.getByText(text('ui.docs_empty'))).toBeVisible();
  await expect(page.getByTestId('biggest-unlock')).toHaveCount(0);
  await expect(page.getByTestId('docs-list').locator(':scope > li')).toHaveCount(0);
});

// ---- privacy: document answers are sensitive and stay in the vault ------------------------------------------------

/** Answers every sync as accepted and keeps what was sent (as consent.spec does). */
async function recordSyncs(context: BrowserContext): Promise<Request[]> {
  const seen: Request[] = [];
  await context.route('**/v1/sync', async (route) => {
    seen.push(route.request());
    const body = JSON.parse(route.request().postData() ?? '{}') as { events?: { event_id: string }[] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: (body.events ?? []).map((e) => ({ event_id: e.event_id, result: 'accepted' })) }) });
  });
  return seen;
}

test('[row 61] with no consent, telling the app about a document sends nothing', async ({ page }) => {
  const sent: Request[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/packs/')) return;
    if (request.method() !== 'GET' || request.url().includes('/v1/')) sent.push(request);
  });
  await setUpAsha(page);
  await openDocuments(page, 'Asha');
  await have(page, 'doc_fixture_marksheet').click();
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
  expect(sent.map((r) => `${r.method()} ${r.url()}`), 'no call at all').toEqual([]);
});

test('[row 61] even with full consent, no synced event carries a document answer', async ({ context, page }) => {
  const seen = await recordSyncs(context);
  await setUpAsha(page);
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-family').click();
  await page.getByTestId('consent-parent-confirm').check();
  await page.getByTestId('consent-full').click();
  await openDocuments(page, 'Asha');
  await have(page, 'doc_fixture_marksheet').click();
  await expect(doc(page, 'doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('sync-now').click();
  await expect(page.getByTestId('sync-status')).toBeVisible();
  expect(seen.length, 'a sync happened').toBeGreaterThan(0);
  const wire = seen.map((request) => request.postData() ?? '').join('\n');
  expect(wire).not.toContain('"doc_fixture_marksheet":');
  expect(wire).not.toMatch(/have_document|doc_answer|"documents"/);
  const keys = new Set(['class_code', 'first_name', 'journey_stage', 'counts', 'applied_total', 'near_gap_stuck', 'last_active_at', 'level', 'notice_key', 'opportunity_id', 'status', 'gaps', 'applied']);
  for (const request of seen) {
    for (const event of (JSON.parse(request.postData() ?? '{}') as { events?: { payload: Record<string, unknown> }[] }).events ?? []) {
      for (const key of Object.keys(event.payload)) expect(keys.has(key), `payload key ${key}`).toBe(true);
    }
  }
});
