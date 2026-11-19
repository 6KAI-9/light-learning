// A P2 app fault, written as a failing test. Uncommitted until app fixes it.
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, ashaWalk, chooseLanguageAndRegion, createProfile, nextScreen, questions } from './support/flow';

async function toMultiEnum(page: Page) {
  const multi = questions.find((item) => item.value_type === 'multi_enum');
  if (!multi) throw new Error('the fixture has no multi_enum question');
  await chooseLanguageAndRegion(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  let screen: string | null = null;
  for (const step of ashaWalk) {
    screen = await nextScreen(page, screen);
    if (screen === `question:${multi.question_id}`) break;
    if (step.type === 'question' && step.question_id && step.answer) {
      const { tapAnswer, question } = await import('./support/flow');
      await tapAnswer(page, question(step.question_id), step.answer);
    } else await page.getByTestId('next').click();
  }
  await expect(page.getByTestId('question')).toHaveAttribute('data-question', multi.question_id);
  return multi;
}

// INT-3: "I don't know" and "Prefer not to say" must be honest ways out. A student who has none of the
// options on a pick-several question needs a way to say "none of these" that is not "I don't know".
test('[INT-3] on a pick-several question a "None of these" button goes on without an answer to the options', async ({ page }) => {
  const multi = await toMultiEnum(page);
  // With nothing picked there is an honest way on that is not "I don't know" (INT-3).
  const none = page.getByRole('button', { name: 'None of these' });
  await expect(none).toBeVisible();
  await expect(none).toBeEnabled();
  await none.click();
  await expect(page.getByTestId('question')).not.toHaveAttribute('data-question', multi.question_id);
});

// ENG-2, INT-3: unknown is never a fail. An empty pick-several answer is a definite "none of the options"
// and can fail a "contains any" condition, so it must take a deliberate tap ("None of these"), never one
// stray tap on Next with nothing chosen.
test('[INT-3] [ENG-2] on a pick-several question Next is disabled until an option is picked', async ({ page }) => {
  const multi = await toMultiEnum(page);
  await expect(page.getByTestId('next')).toBeDisabled();
  const first = multi.options[0];
  if (!first) throw new Error('the multi_enum question has no options');
  await page.getByTestId(`option-${first.option_id}`).click();
  await expect(page.getByTestId('next')).toBeEnabled();
  // Un-picking returns to the safe state.
  await page.getByTestId(`option-${first.option_id}`).click();
  await expect(page.getByTestId('next')).toBeDisabled();
});
