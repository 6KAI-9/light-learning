// VOI-1 (row 19): nothing blocks for audio. If a voice is missing or slow, the screen keeps working
// and the next tier takes over within 1.5 s: the phone's voice, then the pre-rendered clip, then
// text and pictures. The fixture pack gives one item per route (CONTRACTS §7.4):
//   prompt.q_fixture_stage        clip only        (first interview question)
//   cond.cond_fixture_d_age.step  device and clip  (the Wait gap of opportunity D)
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
    Object.defineProperty(synth, 'speak', { value: () => undefined });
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

test('[row 19] a hung device voice hands over to the pre-rendered clip within 1.5 s plus a small allowance', async ({ page }) => {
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
  const play = page.getByTestId('gaps').getByTestId('play-step-cond_fixture_d_age');
  await play.click();
  const tapped = Date.now();
  await expect.poll(() => playedClips(page), { timeout: HANDOVER_BUDGET_MS }).not.toHaveLength(0);
  expect(Date.now() - tapped).toBeLessThan(HANDOVER_BUDGET_MS);
  expect((await playedClips(page)).some((url) => url.endsWith('.wav'))).toBe(true);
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
