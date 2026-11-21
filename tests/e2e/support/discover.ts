// Shared finders, hand-worked tables and flows for the phase C and D specs (rows 53 to 58; ADR-0042).
// Like support/v3.ts and support/auth.ts, elements are found by role and accessible name (FEATURES_V3 section 0 rule 7).
// The names are the ones sent to the app teammate in the phase C message; docs/reviews/v3-phase-c-d.md lists them.
// Wherever a name is a fixture sentence, it comes from the fixture language pack (tests/fixtures/src/language.mjs).
//
// WORLD. The discovery fixtures live in the SECOND district (fixture_district_two-v1) so the main district's hand-worked
// walk, ranking and counts stay as they were. Its eleven opportunities, and Gita's, Ira's and Hari's hand-worked
// results, are in tests/fixtures/src/opportunities.mjs and personas.mjs (all on the demo date D = 2026-11-23).
//
// DISCOVER SCREEN = the existing Matches screen at /matches. It keeps testids `matches` (the list of shown cards),
// `match-<opportunity_id>` (card, with data-status and data-timing) and `see-all`, and gains:
//   tablist "Opportunity types"       tabs "For you", "Scholarships", "Govt exams", "Admissions", "Free courses",
//                                     "Certifications", "Apprenticeships", "Internships". Each tab carries
//                                     data-eligible, data-near and data-need-info (the counts over shown opportunities).
//   text "Nothing verified here yet"  in a tab whose category has no opportunity in the pack at all.
//   button "Filters"                  opens or closes the filter panel (aria-expanded).
//   searchbox "Search opportunities"  in the panel or above the list; filters the list as you type.
//   combobox "Stream"                 options "Any", "Science", "Commerce", "Arts and Humanities", "Technical (ITI, Polytechnic)".
//   comboboxes "State" and "District" options from index.json (labels `state.<id>.name`, `district.<id>.name`); they start
//                                     at the student's own region.
//   checkboxes "Open now", "Closing in 14 days", "Prepare now", "Girls only", "For students with disabilities",
//                                     "No exam needed" (a switch role is also accepted).
//   list "Active filters"             one item per active filter with a button "Remove filter <name>", and a button "Clear all".
//   text "No opportunity fits these filters." when the combination leaves nothing.
// NOTIFICATIONS. The bell is as before (testid `bell`, name "Notifications, N unread", panel role dialog "Notifications",
// testid `notifications-panel`). Each alert is a button with testid `alert-<opportunity_id>-<kind>` (kind closes, opens or
// open) and data-read="true" or "false"; tapping marks it read. Texts are the fixture sentences `ui.alert_*`.
// USEFUL LINKS (route /links) and FAQ (route /faq): footer links "Useful links" and "FAQ".
//   Links page: heading "Useful links"; one link per pack link with the fixture name as its accessible name, the
//   description, the text "Opens online", and an href equal to the pack URL. State links only for the pack's state.
//   FAQ page: one h2 per group (`ui.faq_group_*`); one item per question, testid `faq-<faq_id>` with data-group; tapping
//   the question text opens the item and speaks the answer; a button "Hear this answer" inside the open item speaks it again.
import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { type Answer, type Question, enterPin, nextScreen, tapAnswer } from './flow';
import { expect } from './harness';

export const DISTRICT_TWO = 'fixture_district_two';
export const PACK_TWO = `${DISTRICT_TWO}-v1`;
const PACKS = 'tests/fixtures/packs';
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync([PACKS, ...parts].join('/'), 'utf8')) as T;

export interface PackOpportunity {
  opportunity_id: string;
  name_en: string;
  type: string;
  streams: string[];
  pwd_relevant: boolean;
  girls_only: boolean;
  exam_needed: boolean;
  geographic_scope: string;
  state: string | null;
  documents: { document_id: string; name_en: string }[];
  conditions: { condition_id: string }[];
}
export interface PackPersona {
  persona_id: string;
  first_name: string;
  answers: Record<string, Answer>;
  expected: { opportunity_id: string; expected_status: string; expected_timing_state: string }[];
}
export interface PackLink {
  link_id: string;
  url: string;
  geographic_scope: string;
  state: string | null;
  sort_order: number;
  date_checked: string;
  verified_by: string[];
  name_key: string;
  description_key: string;
}
export interface PackFaq {
  faq_id: string;
  group: string;
  sort_order: number;
  question_key: string;
  answer_key: string;
}

export const opportunitiesTwo = readJson<{ opportunities: PackOpportunity[] }>(PACK_TWO, 'opportunities.json').opportunities;
export const questionsTwo = readJson<{ questions: Question[] }>(PACK_TWO, 'questions.json').questions;
export const personasTwo = readJson<{ personas: PackPersona[] }>(PACK_TWO, 'personas.json').personas;
export const linksOf = (packId: string): PackLink[] => readJson<{ links: PackLink[] }>(packId, 'links.json').links;
export const faqOf = (packId: string): PackFaq[] => readJson<{ faq: PackFaq[] }>(packId, 'faq.json').faq;

/** Language items by key, for the English and Hindi fixture packs (ui.json plus both district files). */
export function itemsOf(code: 'en' | 'hi'): Map<string, { text: string; spoken: string }> {
  const dir = `lang-${code}-v1`;
  const manifest = readJson<{ files: { path: string }[] }>(dir, 'manifest.json');
  const map = new Map<string, { text: string; spoken: string }>();
  for (const file of manifest.files.filter((f) => f.path.endsWith('.json'))) {
    for (const item of readJson<{ items: { key: string; text: string; speech: { spoken_text: string } }[] }>(dir, file.path).items) {
      map.set(item.key, { text: item.text, spoken: item.speech.spoken_text });
    }
  }
  return map;
}

export const letterOf = (id: string): string => id.replace('opp_fixture_', '');
export const oppId = (letter: string): string => `opp_fixture_${letter}`;
export const nameOf = (letter: string): string => {
  const found = opportunitiesTwo.find((o) => o.opportunity_id === oppId(letter));
  if (!found) throw new Error(`no discovery opportunity ${letter}`);
  return found.name_en;
};

export * from './discover-tables';

// ---------------------------------------------------------------------------------------------------------------
// Flows
// ---------------------------------------------------------------------------------------------------------------

/** Language and the second district, the way the baseline specs choose the first one. */
export async function chooseLanguageAndDistrictTwo(page: Page, language = 'en'): Promise<void> {
  await page.goto('/');
  await page.getByTestId(`language-${language}`).click();
  await page.getByTestId(`region-${DISTRICT_TWO}`).click();
}

/** Answers every question the second district asks, from a persona's hand-worked answers ("I do not know" for any it lacks). */
export async function answerInterviewFor(page: Page, personaId: string): Promise<void> {
  const persona = personasTwo.find((p) => p.persona_id === personaId);
  if (!persona) throw new Error(`no discovery persona ${personaId}`);
  await page.getByTestId('start-interview').click();
  let screen: string | null = null;
  for (let guard = 0; guard < 20; guard += 1) {
    screen = await nextScreen(page, screen);
    if (screen === 'done') break;
    if (screen.startsWith('question:')) {
      const item = questionsTwo.find((q) => q.question_id === screen!.slice('question:'.length));
      if (!item) throw new Error(`the app asked a question the second district does not have: ${screen}`);
      await tapAnswer(page, item, persona.answers[item.field_id] ?? { state: 'unknown' });
    } else {
      await page.getByTestId('next').click();
    }
  }
  await expect(page.getByTestId('matches')).toBeVisible();
}

export interface Signup {
  /** Makes the profile on the sign-up screens, whatever they are at the moment. Set by the spec from support/flow. */
  createProfile: (page: Page, name: string, pin: string) => Promise<void>;
}

/** A student of the second district, signed up and interviewed, standing on the Discover screen. */
export async function setUpDiscovery(page: Page, make: Signup['createProfile'], personaId: string, name: string, pin: string): Promise<void> {
  await chooseLanguageAndDistrictTwo(page);
  await make(page, name, pin);
  await answerInterviewFor(page, personaId);
}

// ---------------------------------------------------------------------------------------------------------------
// Discover screen finders
// ---------------------------------------------------------------------------------------------------------------

export const tablist = (page: Page): Locator => page.getByRole('tablist', { name: /opportunity types/i });
export const tabNamed = (page: Page, name: RegExp): Locator => tablist(page).getByRole('tab', { name });
export const cardsOnScreen = (page: Page): Locator => page.locator('[data-testid="matches"] [data-testid^="match-"]');

/** The letters of the cards the list shows now (two_a ...), in screen order. */
export async function shownLetters(page: Page): Promise<string[]> {
  const ids = await cardsOnScreen(page).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''));
  return ids.map((id) => letterOf(id.replace(/^match-/, '')));
}

/** Statuses on screen, by letter, read from the cards' data-status. */
export async function shownStatuses(page: Page): Promise<Record<string, string>> {
  const rows = await cardsOnScreen(page).evaluateAll((nodes) =>
    nodes.map((node) => [node.getAttribute('data-testid') ?? '', node.getAttribute('data-status') ?? ''] as const),
  );
  return Object.fromEntries(rows.map(([id, status]) => [letterOf(id.replace(/^match-/, '')), status]));
}

export const sorted = (letters: readonly string[]): string[] => [...letters].sort();

export const filtersButton = (page: Page): Locator => page.getByRole('button', { name: /^filters/i }).first();

export async function openFilters(page: Page): Promise<void> {
  const button = filtersButton(page);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

export const searchBox = (page: Page): Locator => page.getByRole('searchbox', { name: /search opportunities/i });
export const streamSelect = (page: Page): Locator => page.getByRole('combobox', { name: /^stream$/i });
export const stateSelect = (page: Page): Locator => page.getByRole('combobox', { name: /^state$/i });
export const districtSelect = (page: Page): Locator => page.getByRole('combobox', { name: /^district$/i });

export const FILTER_NAMES = {
  openNow: /^open now$/i,
  closing14: /^closing in 14 days$/i,
  prepareNow: /^prepare now$/i,
  girlsOnly: /^girls only$/i,
  pwd: /^for students with disabilities$/i,
  noExam: /^no exam needed$/i,
} as const;

/** A filter toggle: a checkbox, or a switch. */
export const toggle = (page: Page, name: RegExp): Locator =>
  page.getByRole('checkbox', { name }).or(page.getByRole('switch', { name })).first();

export const activeFilters = (page: Page): Locator => page.getByRole('list', { name: /active filters/i });
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The "x" on an active filter's chip: "Remove filter <label>" (the label is the filter's own name, e.g. "Girls only"). */
export const removeChip = (page: Page, label: string): Locator =>
  page.getByRole('button', { name: new RegExp(`remove filter\\s*:?\\s*${escapeRegExp(label)}`, 'i') });
export const clearAll = (page: Page): Locator => page.getByRole('button', { name: /^clear all$/i });

/** Taps a toggle on and waits for the list to settle. */
export async function setToggle(page: Page, name: RegExp, on: boolean): Promise<void> {
  await openFilters(page);
  const control = toggle(page, name);
  if (on) await control.check();
  else await control.uncheck();
  await expect(control).toBeChecked({ checked: on });
}

/** Turns every filter off, the way a student would with "Clear all" (no-op when none is active). */
export async function clearEveryFilter(page: Page): Promise<void> {
  const button = clearAll(page);
  if (await button.isVisible().catch(() => false)) await button.click();
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
}

/**
 * Milliseconds from the user's input event to the first change in the result list, measured inside the page, so Playwright's own
 * round trips are not counted. The CPU is slowed 4 times by the harness, so this is stricter than a mid-range phone.
 */
export async function measureListUpdate(page: Page, act: () => Promise<void>): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __t0: number | null; __t1: number | null; __stop?: () => void };
    w.__stop?.();
    w.__t0 = null;
    w.__t1 = null;
    const record = () => {
      if (w.__t0 === null) w.__t0 = performance.now();
    };
    document.addEventListener('input', record, true);
    document.addEventListener('click', record, true);
    const touchesList = (node: Node | null): boolean => {
      const element = node instanceof Element ? node : node?.parentElement ?? null;
      return !!element?.closest('[data-testid="matches"]') || (element instanceof Element && !!element.querySelector('[data-testid="matches"]'));
    };
    const observer = new MutationObserver((records) => {
      if (w.__t0 === null || w.__t1 !== null) return;
      const changed = records.some((r) => touchesList(r.target) || [...r.addedNodes, ...r.removedNodes].some(touchesList));
      if (changed) w.__t1 = performance.now();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    w.__stop = () => {
      document.removeEventListener('input', record, true);
      document.removeEventListener('click', record, true);
      observer.disconnect();
    };
  });
  await act();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __t1: number | null }).__t1), { timeout: 5_000 }).not.toBeNull();
  return page.evaluate(() => {
    const w = window as unknown as { __t0: number; __t1: number; __stop?: () => void };
    w.__stop?.();
    return w.__t1 - w.__t0;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Alerts (row 56)
// ---------------------------------------------------------------------------------------------------------------

export const bell = (page: Page): Locator => page.getByRole('button', { name: /^notifications, \d+ unread$/i });
export const alertsPanel = (page: Page): Locator => page.getByRole('dialog', { name: /^notifications$/i });
export const alertItem = (page: Page, letter: string, kind: 'closes' | 'opens' | 'open'): Locator =>
  page.getByTestId(`alert-${oppId(letter)}-${kind}`);

export async function unreadCount(page: Page): Promise<number> {
  const label = (await bell(page).getAttribute('aria-label')) ?? '';
  const match = /(\d+) unread/i.exec(label);
  if (!match) throw new Error(`the bell has no unread count in its name: "${label}"`);
  return Number(match[1]);
}

export async function openAlerts(page: Page): Promise<void> {
  if (!(await alertsPanel(page).isVisible().catch(() => false))) await bell(page).click();
  await expect(alertsPanel(page)).toBeVisible();
}

export { enterPin };
