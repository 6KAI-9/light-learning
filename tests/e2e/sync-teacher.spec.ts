// P5: sync and the teacher view against the REAL API (embedded PostgreSQL, fixture pack, see
// support/e2e_server.py). The phone's own request code runs unchanged; its /v1 calls are bridged to the
// server from the browser, and the bridge can cut them off to stand in for airplane mode.
//   row 14 SYN-1: offline changes reach the server after reconnecting, with no duplicates
//   row 15 SYN-2: every identified request body is inspected for fields and opportunity IDs
//   row 17 TCH-0, TCH-1, PTH-6: two students on one phone join a class; the teacher sees both
//   row 33 TCH-2, FAM-3: with consent the teacher sees matches and gaps; without it, only counts
// Opportunities H, I, J, K, L are sensitive-flagged in the fixture pack; A is not.
import type { BrowserContext, Page, Request } from '@playwright/test';
import { expect, test } from './support/harness';
import { type ApiServer, DEMO_TEACHER, TEACHER, bridgeApi, classView, startApi, teacherToken } from './support/api';
import { PIN_A, PIN_B, chooseLanguageAndRegion, createProfile, openMatch, unlock, walkAsha } from './support/flow';

const FLAGGED = ['opp_fixture_h', 'opp_fixture_i', 'opp_fixture_j', 'opp_fixture_k', 'opp_fixture_l'];
// CONTRACTS section 5.2: the only payload fields each event type may carry.
const PAYLOAD_KEYS: Record<string, string[]> = {
  class_joined: ['class_code', 'first_name'],
  progress_snapshot: ['journey_stage', 'counts', 'applied_total', 'near_gap_stuck', 'last_active_at'],
  consent_recorded: ['level', 'notice_key'],
  opportunity_result: ['opportunity_id', 'status', 'gaps'],
  opportunity_result_cleared: ['opportunity_id'],
  opportunity_applied: ['opportunity_id', 'applied'],
};
const ENVELOPE = ['event_id', 'profile_id', 'type', 'seq', 'occurred_at', 'schema_version', 'payload'];

let api: ApiServer;
test.beforeAll(async () => {
  api = await startApi(8123);
});
test.afterAll(async () => {
  await api.stop();
});

interface SentEvent {
  event_id: string;
  type: string;
  seq: number;
  payload: Record<string, unknown>;
  [field: string]: unknown;
}
const syncBodies = (seen: Request[]): { profile_id: string; events: SentEvent[] }[] =>
  seen.filter((request) => request.url().endsWith('/v1/sync') && request.postData()).map((request) => JSON.parse(request.postData() as string));
const sentEvents = (seen: Request[]): SentEvent[] => syncBodies(seen).flatMap((body) => body.events);

/** A new student on this phone: interview done by hand-worked answers, then the class code. */
async function enrol(page: Page, name: string, pin: string, classCode: string, firstOnPhone: boolean): Promise<void> {
  if (firstOnPhone) await chooseLanguageAndRegion(page);
  else {
    await page.goto('/');
    await page.getByTestId('new-profile').click();
  }
  await createProfile(page, name, pin, firstOnPhone ? 'avatar_sun' : 'avatar_tree');
  await page.getByTestId('start-interview').click();
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
  await page.goto('/');
  await unlock(page, name, pin);
  await page.getByTestId('open-class').click();
  for (const digit of classCode) await page.getByTestId(`class-key-${digit}`).click();
  await page.getByTestId('class-submit').click();
  await expect(page.getByTestId('open-class')).toBeVisible();
}

async function syncNow(page: Page): Promise<void> {
  await page.getByTestId('sync-now').click();
  await expect(page.getByTestId('sync-status')).toBeVisible();
}

async function consent(page: Page, level: 'basic' | 'full'): Promise<void> {
  await page.getByTestId('open-family').click();
  await page.getByTestId('consent-parent-confirm').check(); // the walk's student is 17: a parent confirms
  await page.getByTestId(`consent-${level}`).click();
  await expect(page.getByTestId('consent')).toHaveAttribute('data-level', level);
  await page.goto('/');
}

async function markApplied(page: Page, letters: string[]): Promise<void> {
  for (const letter of letters) {
    await page.getByTestId('open-matches').click();
    await openMatch(page, letter);
    await page.getByTestId('i-applied').click();
    await page.getByTestId('back').click();
    await page.getByTestId('back').click();
  }
}

async function teacherPage(context: BrowserContext, who: { username: string; password: string }): Promise<Page> {
  await bridgeApi(context, api);
  const page = await context.newPage();
  await page.goto('/teacher');
  await page.getByTestId('teacher-username').fill(who.username);
  await page.getByTestId('teacher-password').fill(who.password);
  await page.getByTestId('teacher-submit').click();
  await expect(page.getByTestId('class-view')).toBeVisible();
  return page;
}

test('[row 14] changes made offline reach the server after reconnecting, and sending twice makes one record', async ({ context, page }) => {
  const bridge = await bridgeApi(context, api);
  bridge.online.value = false;
  await enrol(page, 'Chitra', PIN_A, TEACHER.classCode, true);
  const token = await teacherToken(api, TEACHER);
  // Offline: the class code is saved on the phone, and the server has never heard of Chitra.
  expect((await classView(api, token, TEACHER.classCode)).students.map((s) => s.first_name)).not.toContain('Chitra');

  bridge.online.value = true;
  await syncNow(page);
  const students = (await classView(api, token, TEACHER.classCode)).students.filter((s) => s.first_name === 'Chitra');
  expect(students).toHaveLength(1);
  const counts = students[0]?.counts as Record<string, number>;

  // The same events again, straight to the server: accepted as duplicates, nothing new made.
  const first = syncBodies(bridge.seen).find((body) => body.events.length > 0);
  expect(first).toBeDefined();
  const again = await fetch(`${api.url}/v1/sync`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(first) });
  const results = ((await again.json()) as { results: { result: string }[] }).results;
  expect(results.length).toBe(first?.events.length);
  expect(results.every((item) => item.result === 'duplicate')).toBe(true);
  await syncNow(page);
  const after = (await classView(api, token, TEACHER.classCode)).students.filter((s) => s.first_name === 'Chitra');
  expect(after).toHaveLength(1);
  expect(after[0]?.counts).toEqual(counts);
});

test('[row 15] with default settings no opportunity ID and no extra field leaves the phone', async ({ context, page }) => {
  const bridge = await bridgeApi(context, api);
  await enrol(page, 'Deepa', PIN_A, TEACHER.classCode, true);
  await markApplied(page, ['a']); // "I applied" on an unflagged opportunity, but no consent yet
  await syncNow(page);
  const bodies = bridge.seen.filter((request) => request.postData() || request.url().includes('?')).map((request) => `${request.url()}\n${request.postData() ?? ''}`);
  expect(sentEvents(bridge.seen).length).toBeGreaterThan(0);
  // Not one opportunity ID anywhere in anything sent: URL, query or body.
  for (const text of bodies) expect(text).not.toContain('opp_');
  for (const body of syncBodies(bridge.seen)) {
    expect(Object.keys(body).sort()).toEqual(['events', 'profile_id']);
    for (const event of body.events) {
      expect(Object.keys(event).sort()).toEqual([...ENVELOPE].sort());
      expect(Object.keys(event.payload).sort(), event.type).toEqual([...(PAYLOAD_KEYS[event.type] ?? ['<unknown event type>'])].sort());
    }
  }
  // No answer, birth month or category word in anything sent.
  const wire = bodies.join('\n');
  for (const marker of ['2009-03', 'birth', 'caste', 'income', 'disab', 'granted_by', 'gender']) expect(wire.toLowerCase()).not.toContain(marker);
});

test('[row 15] with Basic consent no sensitive-flagged opportunity ID reaches the server, but an unflagged one does', async ({ context, page }) => {
  const bridge = await bridgeApi(context, api);
  await enrol(page, 'Esha', PIN_A, TEACHER.classCode, true);
  await consent(page, 'basic');
  await unlock(page, 'Esha', PIN_A);
  await markApplied(page, ['h', 'a']);
  await syncNow(page);
  const wire = bridge.seen.map((request) => `${request.url()}\n${request.postData() ?? ''}`).join('\n');
  for (const id of FLAGGED) expect(wire).not.toContain(id);
  expect(wire).toContain('opp_fixture_a');
  expect(sentEvents(bridge.seen).find((event) => event.type === 'consent_recorded')?.payload.level).toBe('basic');
});

test('[row 17] two students on one phone join a class; the teacher signs in and sees both, with the stuck student marked', async ({ browser, context, page }) => {
  const bridge = await bridgeApi(context, api);
  bridge.online.value = false;
  await enrol(page, 'Gita', PIN_A, DEMO_TEACHER.classCode, true);
  await enrol(page, 'Hari', PIN_B, DEMO_TEACHER.classCode, false);
  await markApplied(page, []); // Hari has made no application
  bridge.online.value = true;
  for (const [name, pin] of [['Gita', PIN_A], ['Hari', PIN_B]] as const) {
    await page.goto('/');
    await unlock(page, name, pin);
    await syncNow(page);
  }
  // Gita applies to A and syncs once more: an application only counts after consent, so the totals show it.
  await page.goto('/');
  await unlock(page, 'Gita', PIN_A);
  await consent(page, 'basic');
  await unlock(page, 'Gita', PIN_A);
  await markApplied(page, ['a']);
  await syncNow(page);

  const teacher = await teacherPage(await browser.newContext(), DEMO_TEACHER);
  for (const name of ['Gita', 'Hari']) {
    const row = teacher.getByTestId(`student-${name}`);
    await expect(row).toBeVisible();
    await expect(row).toHaveAttribute('data-stuck', 'false');
    await expect(row).toContainText('Eligible');
  }
  await expect(teacher.getByTestId('student-Gita').getByTestId('applied-total')).toHaveText('1');
  await expect(teacher.getByTestId('student-Hari').getByTestId('applied-total')).toHaveText('0');
  // The seeded student, quiet for 8 days on the demo clock, is the one flagged stuck.
  await expect(teacher.getByTestId('student-Kiran')).toHaveAttribute('data-stuck', 'true');
  await expect(teacher.getByTestId('student-Kiran').getByTestId('stuck-flag')).toBeVisible();
});

test('[row 33] with consent the teacher sees matches and gaps; without it only counts; flagged ones only at Full', async ({ browser, context, page }) => {
  await bridgeApi(context, api);
  await enrol(page, 'Indu', PIN_A, TEACHER.classCode, true); // never consents
  await syncNow(page);
  await enrol(page, 'Jaya', PIN_B, TEACHER.classCode, false);
  await consent(page, 'basic');
  await unlock(page, 'Jaya', PIN_B);
  await syncNow(page);
  await enrol(page, 'Kavya', '2468', TEACHER.classCode, false);
  await consent(page, 'full');
  await unlock(page, 'Kavya', '2468');
  await syncNow(page);

  const teacher = await teacherPage(await browser.newContext(), TEACHER);
  const indu = teacher.getByTestId('student-Indu');
  await expect(indu).toContainText('has not shared matches');
  await expect(indu).toContainText('Eligible');
  await expect(indu).not.toContainText('FIXTURE Scholarship');

  const jaya = teacher.getByTestId('student-Jaya');
  await expect(jaya).toContainText('FIXTURE Scholarship A');
  await expect(jaya).not.toContainText('(sensitive)');
  for (const letter of ['H', 'I', 'J', 'K', 'L']) await expect(jaya).not.toContainText(`FIXTURE Scholarship ${letter}`);

  const kavya = teacher.getByTestId('student-Kavya');
  await expect(kavya).toContainText('FIXTURE Scholarship A');
  await expect(kavya).toContainText('(sensitive)');

  // The API itself, not only the screen: no `matches` at all without consent, none flagged at Basic.
  const view = (await classView(api, await teacherToken(api, TEACHER), TEACHER.classCode)).students;
  const byName = (name: string) => view.find((s) => s.first_name === name);
  expect(byName('Indu')?.matches).toBeFalsy();
  const basic = (byName('Jaya')?.matches ?? []) as { opportunity_id: string }[];
  expect(basic.length).toBeGreaterThan(0);
  expect(basic.some((m) => FLAGGED.includes(m.opportunity_id))).toBe(false);
});

