// Drives the student screens by tapping, as a student would. Test IDs are the app's own.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect } from './harness';

export const PACK = 'fixture_district_one-v1';
export const DISTRICT = 'fixture_district_one';
export const PIN_A = '1234';
export const PIN_B = '5678';

const readJson = <T>(...parts: string[]): T =>
  JSON.parse(readFileSync(path.resolve('tests/fixtures', ...parts), 'utf8')) as T;

interface Option {
  option_id: string;
  label_en: string;
  value: unknown;
  range_min: number | null;
  range_max: number | null;
}
export interface Question {
  question_id: string;
  field_id: string;
  value_type: string;
  tier: number;
  prompt_en: string;
  options: Option[];
}
export interface Answer {
  state: string;
  value?: unknown;
}
export interface WalkStep {
  type: string;
  question_id?: string;
  answer?: Answer;
}
export interface FixtureCondition {
  condition_id: string;
  fix_step_en: string | null;
  source: { url: string; quote: string; quote_language: string };
}
export interface FixtureOpportunity {
  opportunity_id: string;
  name_en: string;
  where_text_en: string;
  official_url: string;
  conditions: FixtureCondition[];
  documents: { document_id: string; name_en: string; required: boolean }[];
  pathway_steps: { step_id: string; step_phase: string; text_en: string }[];
}

export const questions = readJson<{ questions: Question[] }>('packs', PACK, 'questions.json').questions;
export const opportunities = readJson<{ opportunities: FixtureOpportunity[] }>('packs', PACK, 'opportunities.json').opportunities;
/**
 * Asked on the details screen at sign-up since AUTH-2 (FEATURES_V3: first name, picture, birth month and year, class or stage), so
 * the interview no longer asks them. Both are Asha's hand-worked answers: createProfile gives them (birth 2009-03, class 12).
 */
const GIVEN_AT_SIGN_UP = new Set(['q_fixture_stage', 'q_fixture_birth_month']);

/**
 * Asha's hand-worked interview walk (tests/fixtures/cases/interview-walk.json) as the app now runs it: the same steps in the same
 * order, minus the two questions sign-up answers. Every remaining question still has its hand-worked answer and its hand-worked
 * place in the order (the other questions' scores do not depend on a question that is already answered).
 */
export const ashaWalk = readJson<{ steps: WalkStep[] }>('cases', 'interview-walk.json').steps.filter(
  (step) => !(step.type === 'question' && step.question_id && GIVEN_AT_SIGN_UP.has(step.question_id)),
);

export function opportunity(letter: string): FixtureOpportunity {
  const found = opportunities.find((item) => item.opportunity_id === `opp_fixture_${letter}`);
  if (!found) throw new Error(`no fixture opportunity ${letter}`);
  return found;
}

export function question(id: string): Question {
  const found = questions.find((item) => item.question_id === id);
  if (!found) throw new Error(`no fixture question ${id}`);
  return found;
}

/** Records what the app asks the device to say and which clips it plays. Run before page load. */
export async function spyOnVoice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const record = window as unknown as { __spoken: string[]; __clips: string[] };
    record.__spoken = [];
    record.__clips = [];
    const synth = window.speechSynthesis;
    Object.defineProperty(synth, 'getVoices', { value: () => [] });
    Object.defineProperty(synth, 'cancel', { value: () => undefined });
    Object.defineProperty(synth, 'speak', {
      value: (utterance: SpeechSynthesisUtterance) => {
        record.__spoken.push(utterance.text);
        setTimeout(() => {
          utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
          setTimeout(() => utterance.onend?.(new Event('end') as SpeechSynthesisEvent), 5);
        }, 0);
      },
    });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function playAndRecord() {
      record.__clips.push(this.currentSrc || this.src);
      return play.call(this);
    };
  });
}

export const spokenLines = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);

export const playedClips = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __clips: string[] }).__clips);

export async function chooseLanguageAndRegion(page: Page, language = 'en'): Promise<void> {
  await page.goto('/');
  await page.getByTestId(`language-${language}`).click();
  await page.getByTestId(`region-${DISTRICT}`).click();
}

export async function enterPin(page: Page, pin: string): Promise<void> {
  for (const digit of pin) await page.getByTestId(`pin-key-${digit}`).click();
}

/** What the sign-up details screen collects besides the name and picture (AUTH-2). The defaults are Asha's hand-worked values. */
export interface SignUpDetails {
  /** Birth month and year as the engine stores them, YYYY-MM. */
  birth?: string;
  /** A value of the pack's f_education_stage options. */
  stage?: string;
}

/**
 * The AUTH-2 sign-up: one details screen (first name, a picture, birth month and year, class or stage), then the PIN typed twice.
 * Birth month and stage become the engine's own fields f_birth_month and f_education_stage, so the interview never asks them.
 */
export async function createProfile(page: Page, name: string, pin: string, avatar = 'avatar_sun', details: SignUpDetails = {}): Promise<void> {
  const [year, month] = (details.birth ?? '2009-03').split('-') as [string, string];
  await page.getByTestId('first-name').fill(name);
  await page.getByTestId(avatar).click();
  await page.getByLabel(/birth.?month/i).selectOption(month);
  await page.getByLabel(/birth.?year/i).selectOption(year);
  await page.getByLabel(/class.?or.?stage/i).selectOption(details.stage ?? 'class_12');
  await page.getByTestId('next').click();
  await enterPin(page, pin);
  await enterPin(page, pin);
  await expect(page.getByTestId('profile-name')).toHaveText(name);
}

export async function unlock(page: Page, name: string, pin: string): Promise<void> {
  await page.getByTestId(`profile-${name}`).click();
  await enterPin(page, pin);
  await expect(page.getByTestId('profile-name')).toHaveText(name);
}

/** Which interview screen is showing, once it differs from `previous`. */
export async function nextScreen(page: Page, previous: string | null): Promise<string> {
  const handle = await page.waitForFunction((before) => {
    const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`);
    const asked = byId('question')?.getAttribute('data-question');
    const now = asked ? `question:${asked}` : byId('interest-cards') ? 'interest_cards' : byId('why-we-ask') ? 'why_we_ask' : byId('matches') ? 'done' : null;
    return now && now !== before ? now : null;
  }, previous);
  return (await handle.jsonValue()) as string;
}

export async function tapAnswer(page: Page, item: Question, answer: Answer): Promise<void> {
  if (answer.state === 'unknown') return page.getByTestId('answer-dont-know').click();
  if (answer.state === 'prefer_not_to_say') return page.getByTestId('answer-prefer-not').click();
  const tapOption = (option: Option | undefined) => {
    if (!option) throw new Error(`no option for ${item.question_id}: ${JSON.stringify(answer.value)}`);
    return page.getByTestId(`option-${option.option_id}`).click();
  };
  if (item.value_type === 'month') {
    const [year, month] = String(answer.value).split('-');
    await page.getByTestId(`year-${year}`).click();
    return page.getByTestId(`month-${month}`).click();
  }
  if (item.value_type === 'multi_enum') {
    for (const value of answer.value as string[]) await tapOption(item.options.find((o) => o.value === value));
    return page.getByTestId('next').click();
  }
  if (item.value_type === 'number_range') {
    const { min, max } = answer.value as { min?: number; max?: number };
    return tapOption(item.options.find((o) => o.range_min === (min ?? null) && o.range_max === (max ?? null)));
  }
  return tapOption(item.options.find((o) => o.value === answer.value));
}

/** Follows Asha's hand-worked walk for `count` steps of it (all of it if omitted). Every screen must be the hand-worked one, in order. */
export async function walkAsha(page: Page, count = ashaWalk.length): Promise<void> {
  let screen: string | null = null;
  for (const step of ashaWalk.slice(0, count)) {
    screen = await nextScreen(page, screen);
    expect(screen).toBe(step.type === 'question' ? `question:${step.question_id}` : step.type);
    if (step.type === 'question' && step.question_id && step.answer) {
      await tapAnswer(page, question(step.question_id), step.answer);
    } else if (step.type === 'interest_cards' || step.type === 'why_we_ask') {
      await page.getByTestId('next').click();
    }
  }
}

export async function setUpAsha(page: Page): Promise<void> {
  await chooseLanguageAndRegion(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
}

export const match = (letter: string) => `match-opp_fixture_${letter}`;

/** `shown` maps the English source name to what the chosen language shows (default: unchanged). */
export async function openMatch(page: Page, letter: string, shown: (english: string) => string = (english) => english): Promise<void> {
  await page.getByTestId(match(letter)).click();
  await expect(page.getByTestId('opportunity-name')).toHaveText(shown(opportunity(letter).name_en));
}
