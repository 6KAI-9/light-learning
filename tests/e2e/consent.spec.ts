// FAM-2 (row 13): for a student under 18 the family step records parental consent as an event before any
// sensitive data can be shared. FAM-3: two levels, and an 18+ student consents for themself.
// Asha is born 2009-03, so she is 17 on the fixture clock (23 Nov 2026). Opportunity H is sensitive-flagged
// in the fixture pack. The server is stood in for at the network edge only, to read what the phone sends
// (CONTRACTS section 6.4); the phone's consent, outbox and send code run for real.
import type { BrowserContext, Page, Request } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, ashaWalk, chooseLanguageAndRegion, createProfile, nextScreen, openMatch, question, setUpAsha, tapAnswer, unlock } from './support/flow';

interface SentEvent {
  type: string;
  seq: number;
  payload: Record<string, unknown>;
}

/** Answers every sync as accepted and keeps what was sent. */
async function recordSyncs(context: BrowserContext): Promise<Request[]> {
  const seen: Request[] = [];
  await context.route('**/v1/sync', async (route) => {
    seen.push(route.request());
    const body = JSON.parse(route.request().postData() ?? '{}') as { events?: { event_id: string }[] };
    const results = (body.events ?? []).map((event) => ({ event_id: event.event_id, result: 'accepted' }));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results }) });
  });
  return seen;
}

const eventsOf = (requests: Request[]): SentEvent[] =>
  requests.flatMap((request) => (JSON.parse(request.postData() ?? '{}') as { events?: SentEvent[] }).events ?? []);

async function home(page: Page): Promise<void> {
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
}

async function sync(page: Page): Promise<void> {
  await home(page);
  await page.getByTestId('sync-now').click();
  await expect(page.getByTestId('sync-status')).toBeVisible();
}

test('[row 13] an under-18 student cannot record a consent level until a parent or guardian confirms', async ({ page }) => {
  await setUpAsha(page);
  await home(page);
  await page.getByTestId('open-family').click();
  const consent = page.getByTestId('consent');
  await expect(consent).toHaveAttribute('data-grantor', 'parent_guardian');
  await expect(consent).toHaveAttribute('data-level', 'none');
  for (const level of ['none', 'basic', 'full']) await expect(page.getByTestId(`consent-${level}`)).toBeDisabled();
  await page.getByTestId('consent-parent-confirm').check();
  await page.getByTestId('consent-full').click();
  await expect(consent).toHaveAttribute('data-level', 'full');
});

test('[row 13] nothing sensitive is sent before the parental consent event, and the event is sent before it, without who gave it', async ({ context, page }) => {
  const seen = await recordSyncs(context);
  await setUpAsha(page);
  // "I applied" on a sensitive-flagged opportunity, before any consent exists.
  await openMatch(page, 'h');
  await page.getByTestId('i-applied').click();
  await sync(page);
  const before = eventsOf(seen);
  expect(before.some((event) => event.payload.opportunity_id === 'opp_fixture_h')).toBe(false);
  expect(before.some((event) => event.type === 'consent_recorded')).toBe(false);

  await page.getByTestId('open-family').click();
  await page.getByTestId('consent-parent-confirm').check();
  await page.getByTestId('consent-full').click();
  await sync(page);
  const all = eventsOf(seen);
  const consent = all.find((event) => event.type === 'consent_recorded');
  expect(consent?.payload.level).toBe('full');
  const applied = all.find((event) => event.payload.opportunity_id === 'opp_fixture_h');
  expect(applied).toBeDefined();
  // The consent event is first (lower seq), so the server knows the level before it sees a flagged result.
  expect((consent?.seq ?? Infinity) < (applied?.seq ?? 0)).toBe(true);
  // Who consented stays on the phone (CONTRACTS section 5.5).
  const wire = seen.map((request) => request.postData() ?? '').join('\n');
  expect(wire).not.toContain('granted_by');
  expect(wire).not.toContain('parent_guardian');
});

test('[row 13] a Basic consent still keeps a sensitive-flagged "I applied" off the wire, and an unflagged one is sent', async ({ context, page }) => {
  const seen = await recordSyncs(context);
  await setUpAsha(page);
  await home(page);
  await page.getByTestId('open-family').click();
  await page.getByTestId('consent-parent-confirm').check();
  await page.getByTestId('consent-basic').click();
  // Consent comes first here, so an "I applied" can be queued: H is sensitive-flagged, A is not.
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-matches').click();
  await openMatch(page, 'h');
  await page.getByTestId('i-applied').click();
  await page.getByTestId('back').click();
  await openMatch(page, 'a');
  await page.getByTestId('i-applied').click();
  await sync(page);
  const all = eventsOf(seen);
  expect(all.find((event) => event.type === 'consent_recorded')?.payload.level).toBe('basic');
  expect(all.some((event) => event.payload.opportunity_id === 'opp_fixture_a')).toBe(true);
  expect(all.some((event) => event.payload.opportunity_id === 'opp_fixture_h')).toBe(false);
});

test('[FAM-3] a student who is 18 or over consents for themself, with no parent step', async ({ page }) => {
  await chooseLanguageAndRegion(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  let screen: string | null = null;
  for (const step of ashaWalk) {
    screen = await nextScreen(page, screen);
    if (step.type === 'question' && step.question_id && step.answer) {
      // Born January 2004: 22 on the fixture clock.
      const answer = step.question_id === 'q_fixture_birth_month' ? { state: 'answered', value: '2004-01' } : step.answer;
      await tapAnswer(page, question(step.question_id), answer);
    } else if (step.type === 'interest_cards' || step.type === 'why_we_ask') {
      await page.getByTestId('next').click();
    }
  }
  await expect(page.getByTestId('matches')).toBeVisible();
  await home(page);
  await page.getByTestId('open-family').click();
  await expect(page.getByTestId('consent')).toHaveAttribute('data-grantor', 'self');
  await expect(page.getByTestId('consent-parent-confirm')).toHaveCount(0);
  await expect(page.getByTestId('consent-basic')).toBeEnabled();
  await page.getByTestId('consent-basic').click();
  await expect(page.getByTestId('consent')).toHaveAttribute('data-level', 'basic');
});
