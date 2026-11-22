// DOCS-2 (row 64), e2e half: on a Near opportunity "What if I...?" lets the student tick one of its missing steps and see, live, which
// opportunities would change status, using the engine on a copy of the profile; nothing is saved unless the student confirms; a "wait"
// step runs the engine at a later date and has no confirm. The same button is on the document wallet. The property that the results equal
// a fresh engine run and that the stored profile is never mutated is tests/acceptance/what-if.test.ts. Names and ids are in
// docs/reviews/v3-should-whatif.md (one checkbox per missing step, as built).
//
// HAND-WORKING (fixture district one, Asha; tests/fixtures/src/opportunities.mjs, personas.mjs, CONTRACTS 1.5):
//   B is Near with one gap, the mark sheet (cond_fixture_b_doc). With it B has no gap left: Eligible. E (bank, exam, mark sheet) had three
//   fixable gaps, Not eligible (rule 2); with the mark sheet it has two, Near (rule 3). Nothing else changes: B near to eligible, E not
//   eligible to near.
//   D is Near on age: it needs Asha to be 18 (born March 2009). Waiting until the end of March 2027 makes the age rule pass for certain, so D
//   goes near to eligible; a wait is never stored.
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, opportunity, setUpAsha, unlock } from './support/flow';
import { itemsOf } from './support/discover';

const en = itemsOf('en');
const text = (key: string): string => {
  const item = en.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};
const stepText = (letter: string, conditionId: string): string => opportunity(letter).conditions.find((c) => c.condition_id === conditionId)?.fix_step_en ?? '';
const B_FIX = 'cond_fixture_b_doc';
const D_FIX = 'cond_fixture_d_age';

async function openOpportunity(page: Page, letter: string): Promise<void> {
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-matches').click();
  await page.getByTestId(`match-opp_fixture_${letter}`).click();
  await expect(page.getByTestId('opportunity-name')).toBeVisible();
}
async function openPanel(page: Page): Promise<void> {
  const button = page.getByTestId('whatif-open');
  await expect(button).toHaveText(text('ui.whatif_open'));
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}
/** The checkbox of one missing step, named by the gap's own step text. */
const fix = (page: Page, conditionId: string, name: string) => page.getByTestId('whatif-panel').getByRole('checkbox', { name }).and(page.getByTestId(`whatif-step-${conditionId}`));
const changes = (page: Page) => page.locator('[data-testid^="whatif-change-"]');
const change = (page: Page, letter: string) => page.getByTestId(`whatif-change-opp_fixture_${letter}`);

async function statusOnMatches(page: Page, letter: string): Promise<string | null> {
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-matches').click();
  return page.getByTestId(`match-opp_fixture_${letter}`).getAttribute('data-status');
}

test('[row 64] on a Near opportunity ticking a missing step shows exactly what would change, and unticking it clears it', async ({ page, pageErrors }) => {
  await setUpAsha(page);
  await openOpportunity(page, 'b');
  await openPanel(page);
  const box = fix(page, B_FIX, stepText('b', B_FIX));
  await expect(page.getByTestId('whatif-panel').getByRole('checkbox'), 'one checkbox per missing step, and B has one').toHaveCount(1);
  await expect(box).not.toBeChecked();
  await expect(page.getByText(text('ui.whatif_none')), 'nothing ticked: nothing changes').toBeVisible();
  await box.check();
  await expect(changes(page)).toHaveCount(2);
  await expect(change(page, 'b')).toHaveAttribute('data-from', 'near');
  await expect(change(page, 'b')).toHaveAttribute('data-to', 'eligible');
  await expect(change(page, 'e')).toHaveAttribute('data-from', 'not_eligible');
  await expect(change(page, 'e')).toHaveAttribute('data-to', 'near');
  await box.uncheck();
  await expect(changes(page)).toHaveCount(0);
  await expect(page.getByText(text('ui.whatif_none'))).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('[row 64] nothing is saved before the student confirms: closing, or reloading with the step ticked, leaves the statuses as they were', async ({ page }) => {
  await setUpAsha(page);
  await openOpportunity(page, 'b');
  await openPanel(page);
  await fix(page, B_FIX, stepText('b', B_FIX)).check();
  await expect(change(page, 'b')).toBeVisible();
  await page.reload();
  expect(await statusOnMatches(page, 'b'), 'B is still Near after a reload with the step ticked').toBe('near');
  await openOpportunity(page, 'b');
  await openPanel(page);
  await fix(page, B_FIX, stepText('b', B_FIX)).check();
  await page.getByTestId('whatif-close').click();
  expect(await statusOnMatches(page, 'b'), 'B is still Near after closing without saving').toBe('near');
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-documents').click();
  await expect(page.getByTestId('doc-doc_fixture_marksheet'), 'the mark sheet is still "no"').toHaveAttribute('data-have', 'no');
});

test('[row 64] confirming stores the answer like the document wallet does: B becomes Eligible and the mark sheet shows as had', async ({ page }) => {
  await setUpAsha(page);
  await openOpportunity(page, 'b');
  await openPanel(page);
  await fix(page, B_FIX, stepText('b', B_FIX)).check();
  await page.getByTestId('whatif-confirm').click();
  expect(await statusOnMatches(page, 'b')).toBe('eligible');
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-documents').click();
  await expect(page.getByTestId('doc-doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
});

test('[row 64] a wait step shows the later result, has no confirm, and saves nothing', async ({ page }) => {
  await setUpAsha(page);
  await openOpportunity(page, 'd');
  await openPanel(page);
  const wait = page.getByTestId(`whatif-step-${D_FIX}`);
  await wait.check();
  await expect(change(page, 'd')).toHaveAttribute('data-from', 'near');
  await expect(change(page, 'd')).toHaveAttribute('data-to', 'eligible');
  await expect(page.getByTestId('whatif-confirm'), 'waiting cannot be confirmed: it is not something the student did').toHaveCount(0);
  await page.getByTestId('whatif-close').click();
  expect(await statusOnMatches(page, 'd'), 'D is still Near today').toBe('near');
});

test('[row 64] on the document wallet a document the student does not have has the same button, and "I have it" is the confirm', async ({ page }) => {
  await setUpAsha(page);
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
  await page.getByTestId('open-documents').click();
  await page.getByTestId('whatif-doc-doc_fixture_marksheet').click();
  await expect(change(page, 'b')).toHaveAttribute('data-to', 'eligible');
  await expect(change(page, 'e')).toHaveAttribute('data-to', 'near');
  await expect(page.getByTestId('doc-doc_fixture_marksheet'), 'looking is not telling').toHaveAttribute('data-have', 'no');
  await page.getByTestId('doc-doc_fixture_marksheet').getByRole('button', { name: text('ui.docs_have'), exact: true }).click();
  await expect(page.getByTestId('doc-doc_fixture_marksheet')).toHaveAttribute('data-have', 'yes');
});
