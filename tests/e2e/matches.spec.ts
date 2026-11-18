// ENG-3, ENG-5, TIM-3, PTH-1, PTH-2, PTH-5, PTH-6: rows 5, 8, 10, 11, on Asha's hand-worked results,
// all with the network off unless a test says otherwise.
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff, slowCpu, test, waitForOfflineShell } from './support/harness';
import { PIN_A, match, openMatch, opportunity, setUpAsha, spokenLines, spyOnVoice, unlock } from './support/flow';

async function asha(context: BrowserContext, page: Page): Promise<void> {
  await setUpAsha(page);
  await waitForOfflineShell(page);
  await networkOff(context, page);
}

const condition = (letter: string, id: string) => {
  const found = opportunity(letter).conditions.find((item) => item.condition_id === `cond_fixture_${id}`);
  if (!found) throw new Error(`no condition ${id}`);
  return found;
};

test.describe('near matches (ENG-3)', () => {
  test('[row 5] a document gap names the fix type and the step, and plays it', async ({ context, page }) => {
    await spyOnVoice(page);
    await asha(context, page);
    await openMatch(page, 'b');
    await expect(page.getByTestId('opportunity-status')).toHaveAttribute('data-status', 'near');
    await expect(page.getByTestId('gap-cond_fixture_b_doc')).toHaveAttribute('data-fix-type', 'document');
    await expect(page.getByTestId('gap-cond_fixture_b_doc')).toContainText('Get a document');
    const step = condition('b', 'b_doc').fix_step_en ?? '';
    await expect(page.getByTestId('step-cond_fixture_b_doc')).toContainText(step);
    await page.getByTestId('play-step-cond_fixture_b_doc').click();
    await expect.poll(() => spokenLines(page)).toContain(step);
  });

  test('[row 5] a wait gap says how many months, spoken as one whole sentence', async ({ context, page }) => {
    await spyOnVoice(page);
    await asha(context, page);
    await openMatch(page, 'd');
    // D is also a Prepare now item, so the same gap appears again further down the screen.
    const gaps = page.getByTestId('gaps');
    await expect(gaps.getByTestId('gap-cond_fixture_d_age')).toHaveAttribute('data-fix-type', 'wait');
    await expect(gaps.getByTestId('gap-cond_fixture_d_age')).toContainText('Wait');
    const sentence = 'You can apply when you turn old enough, in 4 months.';
    await expect(gaps.getByTestId('step-cond_fixture_d_age')).toContainText(sentence);
    await gaps.getByTestId('play-step-cond_fixture_d_age').click();
    await expect.poll(() => spokenLines(page)).toContain(sentence);
  });

  test('[row 5] two gaps are both named, each with its own fix type', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'c');
    await expect(page.getByTestId('gap-cond_fixture_c_bank')).toHaveAttribute('data-fix-type', 'action');
    await expect(page.getByTestId('gap-cond_fixture_c_exam')).toHaveAttribute('data-fix-type', 'exam');
  });
});

test.describe('"Why?" (ENG-5)', () => {
  for (const letter of ['a', 'b', 'n']) {
    test(`[row 8] every condition of ${letter.toUpperCase()} shows its verbatim quote and source`, async ({ context, page }) => {
      await asha(context, page);
      await openMatch(page, letter);
      await page.getByTestId('why').click();
      await expect(page.getByTestId('why-list')).toBeVisible();
      for (const item of opportunity(letter).conditions) {
        await expect(page.getByTestId(`quote-${item.condition_id}`)).toHaveText(item.source.quote);
        await expect(page.getByTestId(`source-${item.condition_id}`)).toHaveAttribute('href', item.source.url);
      }
    });
  }

  test('[row 8] a Hindi source quote stays in Hindi, with any translation beside it and marked', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'n');
    await page.getByTestId('why').click();
    const item = condition('n', 'n_skills');
    const quote = page.getByTestId(`quote-${item.condition_id}`);
    await expect(quote).toHaveText(item.source.quote);
    await expect(quote).toHaveAttribute('lang', 'hi');
    const translation = page.getByTestId(`translation-${item.condition_id}`);
    await expect(translation).toContainText('Unofficial translation');
    await expect(translation).toContainText('FIXTURE sample rule text in English.');
  });
});

test.describe('Prepare now (TIM-3)', () => {
  test('[row 10] Eligible and Near matches that are not open are marked, and no others', async ({ context, page }) => {
    await asha(context, page);
    for (const letter of ['i', 'q', 'd']) await expect(page.getByTestId(`prepare-opp_fixture_${letter}`), letter).toBeVisible();
    for (const letter of ['a', 'b', 'c', 'g', 'h']) await expect(page.getByTestId(`prepare-opp_fixture_${letter}`), letter).toHaveCount(0);
  });

  test('[row 10] an Eligible opportunity that has closed lists its documents and steps', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'i');
    await expect(page.getByTestId('prepare-now')).toBeVisible();
    await expect(page.getByTestId('prepare-doc-doc_fixture_id')).toContainText('FIXTURE identity card');
    await expect(page.getByTestId('prepare-step-step_fixture_i_prepare')).toContainText('Collect your papers before the window opens.');
  });

  test('[row 10] a Near opportunity lists its gap first', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'd');
    const section = page.getByTestId('prepare-now');
    await expect(section).toContainText('You can apply when you turn old enough, in 4 months.');
    await expect(section.locator('li').first()).toContainText('You can apply when you turn old enough, in 4 months.');
  });

  test('[row 10] open and Need info opportunities do not show it', async ({ context, page }) => {
    await asha(context, page);
    for (const letter of ['a', 'h']) {
      await openMatch(page, letter);
      await expect(page.getByTestId('prepare-now'), letter).toHaveCount(0);
      await page.goBack();
      await expect(page.getByTestId(match('a'))).toBeVisible();
    }
  });

  test('[row 10] last cycle is labelled as last cycle', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'i');
    await expect(page.getByTestId('timing')).toHaveAttribute('data-state', 'closed_this_cycle');
    await expect(page.getByTestId('last-cycle')).toContainText('This is last cycle, not this year.');
    await expect(page.getByTestId('timing-source')).toHaveAttribute('href', 'https://fixture.invalid/tim_fixture_i_1');
  });
});

test.describe('the pathway (PTH-1, PTH-2, PTH-5, PTH-6)', () => {
  test('[row 11] it lists documents, timing, where to go and steps', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'a');
    const record = opportunity('a');
    for (const document of record.documents) await expect(page.getByTestId(`doc-name-${document.document_id}`)).toContainText(document.name_en);
    await expect(page.getByTestId('timing')).toHaveAttribute('data-state', 'open_now');
    await expect(page.getByTestId('where-text')).toHaveText(record.where_text_en);
    for (const step of record.pathway_steps) await expect(page.getByTestId(`step-text-${step.step_id}`)).toContainText(step.text_en);
  });

  test('[row 11] a checklist tick survives closing and reopening the app offline', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'a');
    const tickId = 'doc-tick-doc_fixture_id';
    await expect(page.getByTestId(tickId)).toHaveAttribute('aria-checked', 'false');
    await page.getByTestId(tickId).click();
    await expect(page.getByTestId(tickId)).toHaveAttribute('aria-checked', 'true');

    await page.close();
    const reopened = await context.newPage();
    await slowCpu(context, reopened);
    await networkOff(context, reopened);
    await reopened.goto('/');
    await unlock(reopened, 'Asha', PIN_A);
    await reopened.getByTestId('open-matches').click();
    await openMatch(reopened, 'a');
    await expect(reopened.getByTestId(tickId)).toHaveAttribute('aria-checked', 'true');
  });

  test('[row 11] offline, the hand-off says to show the teacher and offers no portal link', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'a');
    await expect(page.getByTestId('hand-off')).toHaveAttribute('data-mode', 'offline');
    await expect(page.getByTestId('show-teacher')).toContainText('Show this to your teacher.');
    await expect(page.getByTestId('open-portal')).toHaveCount(0);
  });

  test('[row 11] online, the hand-off links to the official portal', async ({ page }) => {
    await setUpAsha(page);
    await openMatch(page, 'a');
    await expect(page.getByTestId('hand-off')).toHaveAttribute('data-mode', 'online');
    await expect(page.getByTestId('open-portal')).toHaveAttribute('href', opportunity('a').official_url);
  });

  test('[row 11] "I applied" is counted on the home screen and survives a restart', async ({ context, page }) => {
    await asha(context, page);
    await openMatch(page, 'a');
    await page.getByTestId('i-applied').click();
    await expect(page.getByTestId('i-applied')).toHaveAttribute('aria-pressed', 'true');

    await page.close();
    const reopened = await context.newPage();
    await slowCpu(context, reopened);
    await networkOff(context, reopened);
    await reopened.goto('/');
    await unlock(reopened, 'Asha', PIN_A);
    await expect(reopened.getByTestId('applied-count')).toHaveAttribute('data-count', '1');
  });
});
