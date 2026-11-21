// Shared finders and flows for the phase B specs (rows 47, 48, 50, 51, 52). Like support/v3.ts, every element is found by
// role and accessible name (FEATURES_V3 section 0 rule 7). The names are the ones sent to the app teammate in the phase B
// message; docs/reviews/v3-phase-b.md lists them. Changing a name in the app means changing it here, once.
//
// The auth card (AUTH-1):
//   region  "Log in or sign up"
//     tab "Student" | tab "Teacher"                (selected one has aria-selected="true")
//     tab "Log in"  | tab "Sign up"                (the mode inside the selected account type)
//     link or button "New here? Sign up"           (shown in Log in mode)
//     link or button "Already have a profile? Log in" (shown in Sign up mode)
//     link "Need help?" whose href holds "faq"
// Student sign-up (AUTH-2), after language and district are chosen the way the baseline specs do it (testids
// language-<code> and region-<district_id> stay):
//   one details screen: textbox "First name", an avatar tile (testid avatar_*), selects "Birth month" (values 01-12),
//   "Birth year" (four-digit values) and "Class or stage" (the values of the pack's f_education_stage options),
//   then the button "Next"; then the PIN pad (testids pin-key-N) to create the PIN, then the pad again to confirm it.
import type { Locator, Page } from '@playwright/test';
import {
  type Answer,
  ashaWalk,
  chooseLanguageAndRegion,
  enterPin,
  nextScreen,
  question,
  tapAnswer,
} from './flow';
import { expect } from './harness';

export const NAME = {
  card: /log ?in|sign ?up/i,
  student: /^student$/i,
  teacher: /^teacher$/i,
  logIn: /^log ?in$/i,
  signUp: /^sign ?up$/i,
  newHere: /new here\??\s*sign ?up/i,
  haveProfile: /already have a profile\??\s*log ?in/i,
  help: /need help/i,
  avatar: /profile|asha/i,
} as const;

export const card = (page: Page): Locator => page.getByRole('region', { name: NAME.card }).first();

export type Who = 'student' | 'teacher';
export type Mode = 'log in' | 'sign up';

const tabFor = (page: Page, who: Who): Locator => card(page).getByRole('tab', { name: NAME[who] });
const modeTab = (page: Page, mode: Mode): Locator => card(page).getByRole('tab', { name: mode === 'log in' ? NAME.logIn : NAME.signUp });

export const isSelected = async (control: Locator): Promise<boolean> => (await control.getAttribute('aria-selected')) === 'true';

export async function chooseWho(page: Page, who: Who): Promise<void> {
  await tabFor(page, who).click();
  await expect(tabFor(page, who)).toHaveAttribute('aria-selected', 'true');
}

export async function chooseMode(page: Page, mode: Mode): Promise<void> {
  await modeTab(page, mode).click();
  await expect(modeTab(page, mode)).toHaveAttribute('aria-selected', 'true');
}

export const switchLink = (page: Page, which: 'newHere' | 'haveProfile'): Locator =>
  card(page).getByRole('link', { name: NAME[which] }).or(card(page).getByRole('button', { name: NAME[which] })).first();

export interface StudentDetails {
  name: string;
  pin: string;
  /** Avatar testid; the baseline specs use avatar_sun and avatar_tree. */
  avatar?: string;
  /** Birth month and year as the engine stores them, YYYY-MM. Asha's hand-worked value. */
  birth?: string;
  /** A value of the pack's f_education_stage options. Asha's hand-worked value. */
  stage?: string;
  /** The PIN typed a second time; defaults to `pin`. A different value is the mismatch case. */
  confirm?: string;
}

/** Fills the details screen and presses Next. Starts on the card with language and district already chosen. */
export async function fillStudentDetails(page: Page, details: StudentDetails): Promise<void> {
  const [year, month] = (details.birth ?? '2009-03').split('-') as [string, string];
  await card(page).getByLabel(/first name/i).fill(details.name);
  await page.getByTestId(details.avatar ?? 'avatar_sun').click();
  await card(page).getByLabel(/birth month/i).selectOption(month);
  await card(page).getByLabel(/birth year/i).selectOption(year);
  await card(page).getByLabel(/class or stage/i).selectOption(details.stage ?? 'class_12');
  await card(page).getByRole('button', { name: /^next$/i }).click();
}

/** Details, then the PIN twice. Ends when the app has left the sign-up (home or the first question). */
export async function signUpStudent(page: Page, details: StudentDetails): Promise<void> {
  await fillStudentDetails(page, details);
  await enterPin(page, details.pin);
  await enterPin(page, details.confirm ?? details.pin);
  await expect(page.getByTestId('profile-name').or(page.getByTestId('question')).first()).toBeVisible();
}

/** A first student on a fresh phone, signed up by tapping. The first screen after sign-up is the app's choice. */
export async function firstStudent(page: Page, details: StudentDetails): Promise<void> {
  await chooseLanguageAndRegion(page);
  await signUpStudent(page, details);
}

/** Opens the first interview question, whether the app went straight there after sign-up or waits on home. */
export async function beginInterview(page: Page): Promise<void> {
  const start = page.getByTestId('start-interview');
  if (!(await page.getByTestId('question').isVisible()) && (await start.isVisible())) await start.click();
  await expect(page.getByTestId('question')).toBeVisible();
}

/**
 * Answers the interview with Asha's hand-worked answers (tests/fixtures/cases/interview-walk.json), asking nothing in
 * a fixed order: whatever question the app shows is answered from her table, or "I don't know" if she was never
 * asked it. Stops with the matches on screen. Her stage and birth month are given at sign-up, so they are not asked here.
 */
export async function finishInterviewLikeAsha(page: Page, maxSteps = 40): Promise<void> {
  let screen: string | null = null;
  for (let step = 0; step < maxSteps; step += 1) {
    screen = await nextScreen(page, screen);
    if (screen === 'done') return;
    if (screen.startsWith('question:')) {
      const id = screen.slice('question:'.length);
      const worked = ashaWalk.find((item) => item.question_id === id)?.answer;
      const answer: Answer = worked ?? { state: 'unknown' };
      await tapAnswer(page, question(id), answer);
    } else {
      await page.getByTestId('next').click();
    }
  }
  throw new Error(`the interview did not reach the matches within ${maxSteps} steps`);
}

/** Asha, signed up with her hand-worked stage and birth month, interview done, matches on screen. */
export async function setUpAshaV3(page: Page, pin = '1234'): Promise<void> {
  await firstStudent(page, { name: 'Asha', pin });
  await beginInterview(page);
  await finishInterviewLikeAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
}

/** Everything the app keeps in page storage, with binary data read byte for byte. */
export function storageDump(page: Page): Promise<{ stores: Record<string, unknown[]>; local: Record<string, string>; session: Record<string, string> }> {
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

/**
 * Device speech that records every utterance and plays each for `durationMs`, so a spec can see two prompts overlap.
 * `cancel()` ends the current one, as the real synth does. Run before page load. Reads with spokenLines() from flow.ts.
 */
export async function spyOnVoiceTimed(page: Page, durationMs = 1200): Promise<void> {
  await page.addInitScript((duration) => {
    const record = window as unknown as { __spoken: string[]; __clips: string[]; __overlaps: string[] };
    record.__spoken = [];
    record.__clips = [];
    record.__overlaps = [];
    const synth = window.speechSynthesis;
    let generation = 0;
    let active = 0;
    Object.defineProperty(synth, 'getVoices', { value: () => [] });
    Object.defineProperty(synth, 'speaking', { get: () => active > 0 });
    Object.defineProperty(synth, 'cancel', {
      value: () => {
        generation += 1;
        active = 0;
      },
    });
    Object.defineProperty(synth, 'speak', {
      value: (utterance: SpeechSynthesisUtterance) => {
        if (active > 0) record.__overlaps.push(utterance.text);
        record.__spoken.push(utterance.text);
        active += 1;
        const mine = generation;
        setTimeout(() => {
          if (mine !== generation) return;
          utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
          setTimeout(() => {
            if (mine !== generation) return;
            active = 0;
            utterance.onend?.(new Event('end') as SpeechSynthesisEvent);
          }, duration);
        }, 0);
      },
    });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function playAndRecord() {
      record.__clips.push(this.currentSrc || this.src);
      return play.call(this);
    };
  }, durationMs);
}

/** Lines spoken while another utterance was still playing (spyOnVoiceTimed only). */
export const overlappingLines = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __overlaps: string[] }).__overlaps);
