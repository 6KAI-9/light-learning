// LNG-1, VOI-3, ENG-5: the demo-path screens in Hindi, on the fixture Hindi pack, offline.
// The fixture Hindi pack marks every sentence with a fixed prefix (tests/fixtures/src/language.mjs).
// That rule is the fixture's, so each expected line is the English source plus the prefix, never
// copied from what the app printed. Official quotes are never translated (ENG-5), so they carry no prefix.
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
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
  walkAsha,
} from './support/flow';

const HI = 'FIXTURE हिन्दी पाठ: ';
const hi = (english: string) => `${HI}${english}`;

async function hindiInterview(context: BrowserContext, page: Page): Promise<void> {
  await chooseLanguageAndRegion(page, 'hi');
  await waitForOfflineShell(page);
  await expect(page.getByTestId('first-name')).toBeVisible();
  await networkOff(context, page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
}

async function hindiMatches(context: BrowserContext, page: Page): Promise<void> {
  await hindiInterview(context, page);
  await walkAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
}

test('[row 3] the first question, its answers and both standing answers are in Hindi, and the prompt plays its Hindi clip', async ({ context, page }) => {
  await spyOnVoice(page);
  await hindiInterview(context, page);
  const first = question(ashaWalk[0]?.question_id ?? '');
  await expect(page.getByTestId('question')).toHaveAttribute('data-question', first.question_id);
  await expect(page.getByTestId('question')).toContainText(hi(first.prompt_en));
  for (const option of first.options) {
    await expect(page.getByTestId(`option-${option.option_id}`)).toContainText(hi(option.label_en));
  }
  await expect(page.getByTestId('answer-dont-know')).toContainText(hi('I do not know'));
  // The fixture marks this prompt as pre-rendered only (CONTRACTS §7.4, VOI-1 tier 2): the phone's
  // voice is never asked, a clip plays instead.
  await expect.poll(() => playedClips(page)).not.toHaveLength(0);
  expect(await spokenLines(page)).not.toContain(hi(first.prompt_en));
});

test('[row 5] a Hindi wait gap shows the fix type in Hindi and speaks the one whole Hindi sentence with its number', async ({ context, page }) => {
  await spyOnVoice(page);
  await hindiMatches(context, page);
  await openMatch(page, 'd', hi);
  const gaps = page.getByTestId('gaps');
  const sentence = hi('You can apply when you turn old enough, in 4 months.');
  await expect(gaps.getByTestId('gap-cond_fixture_d_age')).toContainText(hi('Wait'));
  await expect(gaps.getByTestId('step-cond_fixture_d_age')).toContainText(sentence);
  await gaps.getByTestId('play-step-cond_fixture_d_age').click();
  await expect.poll(() => spokenLines(page)).toContain(sentence);
});

test('[row 8] in Hindi the official quote stays as the source wrote it, and the labels around it are Hindi', async ({ context, page }) => {
  await hindiMatches(context, page);
  await openMatch(page, 'a', hi);
  await page.getByTestId('why').click();
  for (const item of opportunity('a').conditions) {
    const quote = page.getByTestId(`quote-${item.condition_id}`);
    await expect(quote).toHaveText(item.source.quote);
    await expect(quote).not.toContainText('हिन्दी');
    await expect(page.getByTestId(`source-${item.condition_id}`)).toContainText(hi('Official source'));
  }
});

test('[row 8] a Hindi source quote stays in Hindi and its English translation is marked unofficial, in Hindi', async ({ context, page }) => {
  await hindiMatches(context, page);
  await openMatch(page, 'n', hi);
  await page.getByTestId('why').click();
  const item = opportunity('n').conditions.find((c) => c.condition_id === 'cond_fixture_n_skills');
  if (!item) throw new Error('no condition n_skills');
  await expect(page.getByTestId(`quote-${item.condition_id}`)).toHaveText(item.source.quote);
  await expect(page.getByTestId(`translation-${item.condition_id}`)).toContainText(hi('Unofficial translation'));
});

test('[row 11] the Hindi hand-off gives where to go, the documents and the steps in Hindi', async ({ context, page }) => {
  await spyOnVoice(page);
  await hindiMatches(context, page);
  await openMatch(page, 'a', hi);
  const record = opportunity('a');
  // ADR-0027: the where-to-go sentence is a language item, so it shows in Hindi, not in the English source.
  await expect(page.getByTestId('where-text')).toHaveText(hi(record.where_text_en));
  await page.getByTestId('play-where-text').click();
  await expect.poll(() => spokenLines(page)).toContain(hi(record.where_text_en));
  for (const document of record.documents) {
    await expect(page.getByTestId(`doc-name-${document.document_id}`)).toContainText(hi(document.name_en));
  }
  for (const step of record.pathway_steps) {
    await expect(page.getByTestId(`step-text-${step.step_id}`)).toContainText(hi(step.text_en));
  }
  await expect(page.getByTestId('show-teacher')).toContainText(hi('Show this to your teacher.'));
});
