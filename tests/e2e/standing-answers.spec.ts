// VOI-1, VOI-3, INT-3: the standing answers read themselves aloud. A student who reads slowly must be
// able to hear what "I don't know", "Prefer not to say" and "None of these" say before tapping them.
// Choice: the TAP-TO-HEAR way, a speaker button beside each answer, the same way every other spoken
// control works (VOI-1 says nothing blocks for audio and the prompt already speaks itself when the screen
// opens; speaking on focus would talk over a screen reader and over the question). Each button speaks its
// own label as ONE whole sentence (VOI-3), is at least 48 px (CLAUDE.md), and the answer itself stays a
// separate control that works without audio (row 19 budget). Hooks: speak-dont-know, speak-prefer-not,
// speak-none-of-these beside answer-dont-know, answer-prefer-not, answer-none-of-these.
// Expected words: the fixture packs' own labels (common.*), plus the Hindi marker, never the app's output.
import type { Page } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { PIN_A, ashaWalk, chooseLanguageAndRegion, createProfile, nextScreen, question, spokenLines, spyOnVoice, tapAnswer } from './support/flow';

const HI = 'FIXTURE हिन्दी पाठ: ';
const LANGUAGES: [string, (english: string) => string][] = [
  ['en', (english) => english],
  ['hi', (english) => `${HI}${english}`],
];
// Fixture questions: a tier 1 question for "I don't know", the pick-several one for "None of these",
// and a tier 3 (sensitive) one, where "Prefer not to say" is offered.
// The stage question moved to the sign-up details screen (AUTH-2), so the first tier 1 question the interview asks is gender.
const TIER_ONE = 'q_fixture_gender';
const PICK_SEVERAL = 'q_fixture_skills';
const TIER_THREE = 'q_fixture_income';

async function startInterview(context: import('@playwright/test').BrowserContext, page: Page, language: string): Promise<void> {
  await chooseLanguageAndRegion(page, language);
  await waitForOfflineShell(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
}

/** Continues Asha's hand-worked walk from where it stopped, until `target` is the question on screen. */
function walker(page: Page) {
  let at = 0;
  let screen: string | null = null;
  let waiting = false; // stopped on a question that has not been answered yet
  return async (target: string): Promise<void> => {
    for (; at < ashaWalk.length; at += 1) {
      const step = ashaWalk[at];
      if (!step) break;
      if (!waiting) screen = await nextScreen(page, screen);
      if (screen === `question:${target}` && !waiting) {
        waiting = true;
        return;
      }
      waiting = false;
      if (step.type === 'question' && step.question_id && step.answer) await tapAnswer(page, question(step.question_id), step.answer);
      else await page.getByTestId('next').click();
    }
    throw new Error(`never reached ${target}`);
  };
}

for (const [language, said] of LANGUAGES) {
  test(`[VOI-1] [INT-3] in ${language} each standing answer speaks its own label as one whole sentence`, async ({ context, page }) => {
    await spyOnVoice(page);
    await startInterview(context, page, language);

    await expect(page.getByTestId('question')).toHaveAttribute('data-question', TIER_ONE);
    const speakDontKnow = page.getByTestId('speak-dont-know');
    const box = await speakDontKnow.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(48);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
    let before = (await spokenLines(page)).length;
    await speakDontKnow.click();
    await expect.poll(async () => (await spokenLines(page)).slice(before)).toEqual([said('I do not know')]);
    // Tapping to hear is not answering: the same question is still on screen.
    await expect(page.getByTestId('question')).toHaveAttribute('data-question', TIER_ONE);

    const walkTo = walker(page);
    await walkTo(PICK_SEVERAL);
    before = (await spokenLines(page)).length;
    await page.getByTestId('speak-none-of-these').click();
    await expect.poll(async () => (await spokenLines(page)).slice(before)).toEqual([said('None of these')]);

    await walkTo(TIER_THREE);
    before = (await spokenLines(page)).length;
    await page.getByTestId('speak-prefer-not').click();
    await expect.poll(async () => (await spokenLines(page)).slice(before)).toEqual([said('Prefer not to say')]);
    await expect(page.getByTestId('question')).toHaveAttribute('data-question', TIER_THREE);
  });
}

test('[VOI-1] [INT-3] a standing answer never waits for its audio: with a hung voice it is still answerable at once', async ({ context, page }) => {
  await page.addInitScript(() => {
    const synth = window.speechSynthesis;
    Object.defineProperty(synth, 'getVoices', { value: () => [] });
    Object.defineProperty(synth, 'cancel', { value: () => undefined });
    Object.defineProperty(synth, 'speak', { value: () => undefined }); // accepts the sentence, never starts
  });
  await startInterview(context, page, 'en');
  await page.getByTestId('speak-dont-know').click();
  const tapped = Date.now();
  await page.getByTestId('answer-dont-know').click();
  await expect(page.getByTestId('question')).not.toHaveAttribute('data-question', TIER_ONE);
  expect(Date.now() - tapped).toBeLessThan(2500);
});
