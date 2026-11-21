// INT-1, INT-3, INT-5, APP-2: rows 3 and 25. The whole interview by taps and audio, offline, and
// no saved answer is lost when the app is killed.
import { createHash } from 'node:crypto';
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff, slowCpu, test, waitForOfflineShell } from './support/harness';
import {
  PIN_A,
  ashaWalk,
  chooseLanguageAndRegion,
  createProfile,
  nextScreen,
  playedClips,
  question,
  spokenLines,
  spyOnVoice,
  tapAnswer,
  unlock,
  walkAsha,
} from './support/flow';

const MIN_TAP_TARGET = 48;
// This one prompt has only a pre-rendered clip in the fixture pack (CONTRACTS §7.4).
// The stage question moved to the sign-up details screen (AUTH-2); the clip-only item is now the first question asked, gender.
const CLIP_ONLY_QUESTION = 'q_fixture_gender';
const clipName = (key: string) => `${createHash('sha256').update(key).digest('hex').slice(0, 16)}.wav`;

async function offlineWithProfile(context: BrowserContext, page: Page): Promise<void> {
  await chooseLanguageAndRegion(page);
  await waitForOfflineShell(page);
  await expect(page.getByTestId('first-name')).toBeVisible();
  await networkOff(context, page);
  await createProfile(page, 'Asha', PIN_A);
}

test('[row 3] the whole interview finishes offline with taps alone, each prompt spoken', async ({ context, page, pageErrors }) => {
  await spyOnVoice(page);
  await offlineWithProfile(context, page);
  await page.getByTestId('start-interview').click();

  let screen: string | null = null;
  for (const step of ashaWalk) {
    screen = await nextScreen(page, screen);
    expect(screen).toBe(step.type === 'question' ? `question:${step.question_id}` : step.type);
    if (step.type === 'done') break;
    if (step.type !== 'question' || !step.question_id || !step.answer) {
      await page.getByTestId('next').click();
      continue;
    }
    const item = question(step.question_id);
    if (item.question_id === CLIP_ONLY_QUESTION) {
      await expect.poll(() => playedClips(page), item.question_id).toContainEqual(expect.stringContaining(clipName(`prompt.${item.question_id}`)));
    } else {
      await expect.poll(() => spokenLines(page), item.question_id).toContain(item.prompt_en);
    }
    await tapAnswer(page, item, step.answer);
  }
  await expect(page.getByTestId('matches')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('[row 3] every answer is a large tap target with a picture or label, and a prompt can be replayed', async ({ context, page }) => {
  await spyOnVoice(page);
  await offlineWithProfile(context, page);
  await page.getByTestId('start-interview').click();
  // The first question asked is the clip-only one; this checks the second, a device-speech item, which can be replayed.
  await walkAsha(page, 1);
  await nextScreen(page, `question:${CLIP_ONLY_QUESTION}`);
  const secondId = ashaWalk[1]?.question_id ?? '';

  const targets = page.getByTestId('question').locator('..').getByRole('button');
  expect(await targets.count()).toBeGreaterThan(2);
  for (const target of await targets.all()) {
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
  }

  const prompt = question(secondId).prompt_en;
  await expect.poll(() => spokenLines(page)).toContain(prompt);
  const before = (await spokenLines(page)).filter((line) => line === prompt).length;
  await page.getByTestId('replay-prompt').click();
  await expect.poll(async () => (await spokenLines(page)).filter((line) => line === prompt).length).toBe(before + 1);
});

test('[row 3] "I do not know" is always offered, and "Prefer not to say" only on sensitive questions', async ({ context, page }) => {
  await offlineWithProfile(context, page);
  await page.getByTestId('start-interview').click();
  let screen: string | null = null;
  for (const step of ashaWalk) {
    screen = await nextScreen(page, screen);
    if (step.type === 'done') break;
    if (step.type !== 'question' || !step.question_id || !step.answer) {
      await page.getByTestId('next').click();
      continue;
    }
    const item = question(step.question_id);
    await expect(page.getByTestId('answer-dont-know'), item.question_id).toBeVisible();
    await expect(page.getByTestId('answer-prefer-not'), item.question_id).toHaveCount(item.tier === 3 ? 1 : 0);
    await tapAnswer(page, item, step.answer);
  }
});

test('[row 25] killing the app after answer 4 loses none of the four answers', async ({ context, page }) => {
  await offlineWithProfile(context, page);
  await page.getByTestId('start-interview').click();
  await walkAsha(page, 4);
  const fifth = ashaWalk[4]?.question_id;
  await nextScreen(page, `question:${ashaWalk[3]?.question_id}`);
  await expect(page.getByTestId('question')).toHaveAttribute('data-question', fifth ?? '');

  const crashed = page.waitForEvent('crash');
  const cdp = await context.newCDPSession(page);
  void cdp.send('Page.crash').catch(() => undefined);
  await crashed;
  await page.close();

  const reopened = await context.newPage();
  await slowCpu(context, reopened);
  await networkOff(context, reopened);
  await reopened.goto('/');
  await unlock(reopened, 'Asha', PIN_A);
  await reopened.getByTestId('start-interview').click();
  // The fifth question comes next only if the engine still has all four answers (hand-worked walk).
  await expect(reopened.getByTestId('question')).toHaveAttribute('data-question', fifth ?? '');
});
