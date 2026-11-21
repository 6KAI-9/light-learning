// VOI-1 (row 19), order per ADR-0032 and its clarification, CONTRACTS §4.3: nothing blocks for audio.
//  - an UNSLOTTED item that has a clip (routes include `prerendered`, `audio` set) plays the clip first,
//    then device speech, then text and pictures;
//  - a SLOTTED item (a number, name or date) keeps device speech first, speaking the whole sentence with
//    its values; its no-number clip is the fallback and the number stays on screen (VOI-3);
//  - an item without a clip starts with device speech.
// Each tier that is missing or slow hands over within 1.5 s and the screen keeps working. The fixture
// pack gives one item per case (CONTRACTS §7.4):
//   prompt.q_fixture_gender       clip only                  (first interview question since AUTH-2 moved stage to sign-up)
//   ui.heard_of_this              unslotted, device and clip (the "heard of this?" prompt): clip first
//   cond.cond_fixture_d_age.step  slotted, device and clip   (the Wait gap of opportunity D): device first
//   every other item with a voice device only                (e.g. ui.matches_so_far): device first
import type { Page } from '@playwright/test';
import { expect, test, waitForOfflineShell } from './support/harness';
import {
  PIN_A,
  ashaWalk,
  chooseLanguageAndRegion,
  createProfile,
  openMatch,
  opportunity,
  playedClips,
  question,
  spokenLines,
  spyOnVoice,
  tapAnswer,
  walkAsha,
} from './support/flow';

// VOI-1 says 1.5 s. Allow a little for the slowed CPU and the poll, never more than 1 s extra.
const HANDOVER_BUDGET_MS = 2500;

/** Device speech that accepts the utterance and then never starts, like a voice that hangs. */
async function stallDeviceVoice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const synth = window.speechSynthesis;
    Object.defineProperty(synth, 'getVoices', { value: () => [] });
    Object.defineProperty(synth, 'cancel', { value: () => undefined });
    const counter = window as unknown as { __speakCalls?: number };
    counter.__speakCalls = 0;
    Object.defineProperty(synth, 'speak', {
      value: () => {
        counter.__speakCalls = (counter.__speakCalls ?? 0) + 1;
      },
    });
  });
}

// Page routes cannot see what the service worker answers from its cache, and the worker caches the
// clips. The tests that break the clip route block the worker, so the request really goes out and fails.
async function startInterview(page: Page, withWorker = true): Promise<void> {
  await chooseLanguageAndRegion(page);
  if (withWorker) await waitForOfflineShell(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  await expect(page.getByTestId('question')).toBeVisible();
}

const HEARD_TEXT = 'Have you heard of this before?';
const STEP_D_FULL = 'You can apply when you turn old enough, in 4 months.';

/** Opens opportunity D, whose screen has the unslotted clip item (the heard prompt) and the slotted Wait step. */
async function openOpportunityD(page: Page) {
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
  await openMatch(page, 'd');
  return {
    heard: page.getByTestId('play-heard-prompt'),
    step: page.getByTestId('gaps').getByTestId('play-step-cond_fixture_d_age'),
  };
}

const speakCalls = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __speakCalls: number }).__speakCalls);

const heardLines = async (page: Page): Promise<number> =>
  (await spokenLines(page)).filter((line) => line.includes(HEARD_TEXT)).length;

test('[row 19] ADR-0032: an unslotted clip item plays its clip without waiting for a hung device voice, and never calls the device voice', async ({ page }) => {
  await stallDeviceVoice(page);
  await page.addInitScript(() => {
    const record = window as unknown as { __clips: string[] };
    record.__clips = [];

    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function playAndRecord() {
      record.__clips.push(this.currentSrc || this.src);
      return play.call(this);
    };
  });
  await startInterview(page);
  await walkAsha(page); // device speech hangs on every screen; the walk must still finish by taps
  await expect(page.getByTestId('matches')).toBeVisible();
  await openMatch(page, 'd');
  const heard = page.getByTestId('play-heard-prompt');
  // The screen's own entry speech settles first (the heard prompt speaks on show, by clip), so the counts below are for the tap alone.
  await expect.poll(() => playedClips(page), { timeout: HANDOVER_BUDGET_MS }).not.toHaveLength(0);
  await page.waitForTimeout(600);
  const callsBefore = await speakCalls(page);
  const clipsBefore = (await playedClips(page)).length;
  await heard.click();
  const tapped = Date.now();
  await expect.poll(async () => (await playedClips(page)).length, { timeout: HANDOVER_BUDGET_MS }).toBeGreaterThan(clipsBefore);
  expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
  expect((await playedClips(page)).slice(clipsBefore).some((url) => url.endsWith('.wav'))).toBe(true);
  // Clip first: the hung device voice was never even asked for this item.
  expect(await speakCalls(page)).toBe(callsBefore);
});

test('[row 19] ADR-0032 (a): an unslotted item with a clip and a working device voice plays the clip first and no device utterance happens for it', async ({ page }) => {
  await spyOnVoice(page); // the device voice works: it accepts and starts every utterance
  await startInterview(page);
  const { heard } = await openOpportunityD(page);
  await expect.poll(() => playedClips(page), { timeout: HANDOVER_BUDGET_MS }).not.toHaveLength(0);
  await page.waitForTimeout(600); // let the entry speech settle
  const spokenBefore = (await spokenLines(page)).length;
  const clipsBefore = (await playedClips(page)).length;
  await heard.click();
  await expect.poll(async () => (await playedClips(page)).length, { timeout: HANDOVER_BUDGET_MS }).toBeGreaterThan(clipsBefore);
  expect((await playedClips(page)).slice(clipsBefore).some((url) => url.endsWith('.wav'))).toBe(true);
  await expect(heard).toHaveAttribute('data-voice-route', 'clip');
  // Give a device fallback every chance to wrongly fire, then check it did not.
  await page.waitForTimeout(1800);
  expect((await spokenLines(page)).slice(spokenBefore).some((line) => line.includes(HEARD_TEXT))).toBe(false);
});

test('[row 19] ADR-0032 (a, slotted): a slotted item speaks the whole sentence with its number by device first, and no clip is played for it', async ({ page }) => {
  await spyOnVoice(page);
  await startInterview(page);
  const { step } = await openOpportunityD(page);
  await page.waitForTimeout(600); // let the entry speech settle
  const spokenBefore = (await spokenLines(page)).length;
  const clipsBefore = (await playedClips(page)).length;
  await step.click();
  const tapped = Date.now();
  await expect
    .poll(async () => (await spokenLines(page)).slice(spokenBefore).some((line) => line.includes(STEP_D_FULL)), {
      timeout: HANDOVER_BUDGET_MS,
    })
    .toBe(true);
  expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
  await page.waitForTimeout(1800);
  // The number is in the spoken sentence, and the clip (which has no number) did not take its place.
  expect((await playedClips(page)).length).toBe(clipsBefore);
  await expect(page.getByTestId('gaps').getByTestId('step-cond_fixture_d_age')).toContainText(STEP_D_FULL);
});

test('[row 19] ADR-0032 (slotted fallback, hung device): a slotted item whose device voice hangs plays its no-number clip within 1.5 s plus the allowance, and the number stays on screen', async ({ page }) => {
  await stallDeviceVoice(page);
  await page.addInitScript(() => {
    const record = window as unknown as { __clips: string[] };
    record.__clips = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function playAndRecord() {
      record.__clips.push(this.currentSrc || this.src);
      return play.call(this);
    };
  });
  await startInterview(page);
  const { step } = await openOpportunityD(page);
  await page.waitForTimeout(600);
  const callsBefore = await speakCalls(page);
  const clipsBefore = (await playedClips(page)).length;
  await step.click();
  const tapped = Date.now();
  // Device speech is tried first (it is asked and hangs), then the no-number clip plays.
  await expect.poll(async () => (await playedClips(page)).length, { timeout: HANDOVER_BUDGET_MS }).toBeGreaterThan(clipsBefore);
  expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
  expect(await speakCalls(page)).toBeGreaterThan(callsBefore);
  expect((await playedClips(page)).slice(clipsBefore).some((url) => url.endsWith('.wav'))).toBe(true);
  await expect(page.getByTestId('gaps').getByTestId('step-cond_fixture_d_age')).toContainText(STEP_D_FULL);
});

test('[row 19] ADR-0032 (slotted fallback, no device voice): with no device speech at all, the no-number clip plays and the number stays on screen', async ({ page }) => {
  await page.addInitScript(() => {
    // A browser with no speech synthesis at all: the property is gone, so `'speechSynthesis' in window` is false.
    delete (Window.prototype as unknown as Record<string, unknown>).speechSynthesis;
    const record = window as unknown as { __clips: string[] };
    record.__clips = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function playAndRecord() {
      record.__clips.push(this.currentSrc || this.src);
      return play.call(this);
    };
  });
  await startInterview(page);
  const { step } = await openOpportunityD(page);
  await page.waitForTimeout(600);
  const clipsBefore = (await playedClips(page)).length;
  await step.click();
  const tapped = Date.now();
  await expect.poll(async () => (await playedClips(page)).length, { timeout: HANDOVER_BUDGET_MS }).toBeGreaterThan(clipsBefore);
  expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
  await expect(page.getByTestId('gaps').getByTestId('step-cond_fixture_d_age')).toContainText(STEP_D_FULL);
});

test('[row 19] ADR-0032 (c): an item without a clip is unchanged: device speech first and no clip is played for it', async ({ page }) => {
  await spyOnVoice(page);
  await startInterview(page);
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
  await page.waitForTimeout(500); // let any entry speech on this screen settle
  const clipsBefore = (await playedClips(page)).length;
  const spokenBefore = (await spokenLines(page)).length;
  const speaker = page.getByTestId('replay-prompt');
  await speaker.click();
  const tapped = Date.now();
  await expect.poll(async () => (await spokenLines(page)).length, { timeout: HANDOVER_BUDGET_MS }).toBeGreaterThan(spokenBefore);
  expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
  expect((await playedClips(page)).length).toBe(clipsBefore);
});

test.describe('the clip fails for an unslotted clip item (ADR-0032 b)', () => {
  test.use({ serviceWorkers: 'block' });

  for (const [name, handler] of [
    ['404', (route: import('@playwright/test').Route) => route.fulfill({ status: 404, body: 'gone' })],
    ['never arrives', () => new Promise<void>(() => undefined)],
  ] as const) {
    test(`[row 19] ADR-0032 (b): a clip that ${name} hands over to device speech within 1.5 s plus a small allowance`, async ({ page }) => {
      await spyOnVoice(page);
      await page.route('**/*.wav', handler);
      await startInterview(page, false);
      const { heard } = await openOpportunityD(page);
      // Any entry speech of the screen goes through the same failing clip and hands over within 1.5 s; let it
      // finish so the count below is for the tap alone.
      await page.waitForTimeout(3000);
      const linesBefore = await heardLines(page);
      const clipsBefore = (await playedClips(page)).length;
      await heard.click();
      const tapped = Date.now();
      await expect.poll(() => heardLines(page), { timeout: HANDOVER_BUDGET_MS }).toBeGreaterThan(linesBefore);
      expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
      // The clip really was tried first.
      expect((await playedClips(page)).length).toBeGreaterThan(clipsBefore);
      // (d) the screen kept working meanwhile.
      await page.getByTestId('why').click();
    });
  }
});

test.describe('the clip route is broken', () => {
  test.use({ serviceWorkers: 'block' });

  test('[row 19] a clip that never arrives leaves the screen working and ends in text only within the budget', async ({ page }) => {
    await spyOnVoice(page);
    // Every clip request hangs: the slowest possible failure.
    await page.route('**/*.wav', () => new Promise(() => undefined));
    await startInterview(page, false);
    const first = question(ashaWalk[0]?.question_id ?? '');
    const started = Date.now();
    // The question is answerable at once, while the audio is still being waited for.
    await expect(page.getByTestId('question')).toHaveAttribute('data-question', first.question_id);
    const answer = ashaWalk[0]?.answer;
    if (!answer) throw new Error('the walk has no first answer');
    await tapAnswer(page, first, answer);
    expect(Date.now() - started).toBeLessThan(HANDOVER_BUDGET_MS);
    // The next question is not the first one, so it is a device-speech item; go back is not needed:
    // check the clip-only prompt separately by replaying it on a fresh page below.
    await expect(page.getByTestId('question')).not.toHaveAttribute('data-question', first.question_id);
  });

  test('[row 19] a missing clip for a clip-only prompt gives text only within 1.5 s plus a small allowance', async ({ page }) => {
    await spyOnVoice(page);
    await page.route('**/*.wav', (route) => route.fulfill({ status: 404, body: 'gone' }));
    await startInterview(page, false);
    const speaker = page.getByTestId('replay-prompt');
    await speaker.click();
    const tapped = Date.now();
    await expect(speaker).toHaveAttribute('data-voice-phase', 'text_only', {
      timeout: HANDOVER_BUDGET_MS,
    });
    expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
    // The words are still on screen, and the student can still answer.
    await expect(page.getByTestId('question')).toBeVisible();
    const first = question(ashaWalk[0]?.question_id ?? '');
    await expect(page.getByTestId('question')).toContainText(first.prompt_en);
    await expect(page.getByTestId('answer-dont-know')).toBeEnabled();
  });

  test('[row 19] with the device voice hung and no clip, the Wait step stays readable and the next screen opens', async ({ page }) => {
    await stallDeviceVoice(page);
    await page.route('**/*.wav', (route) => route.abort());
    await startInterview(page, false);
    await walkAsha(page);
    await openMatch(page, 'd');
    const play = page.getByTestId('gaps').getByTestId('play-step-cond_fixture_d_age');
    await play.click();
    await expect(play).toHaveAttribute('data-voice-phase', 'text_only', {
      timeout: 2 * HANDOVER_BUDGET_MS,
    });
    await expect(page.getByTestId('gaps').getByTestId('step-cond_fixture_d_age')).toContainText(
      'You can apply when you turn old enough, in 4 months.',
    );
    await page.getByTestId('why').click();
    const condition = opportunity('d').conditions[0];
    if (!condition) throw new Error('no condition on fixture D');
    await expect(page.getByTestId(`quote-${condition.condition_id}`)).toHaveText(condition.source.quote);
  });
});
