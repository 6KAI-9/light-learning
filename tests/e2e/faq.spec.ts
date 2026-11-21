// NAV-3 (row 58), e2e half: the FAQ page has 15 to 20 questions in seven groups, every one in English and Hindi, including the five
// required questions; tapping a question opens it and reads its answer aloud, offline. The data half (every row in both languages,
// 15-20 rows, seven groups) is core-tools' tests/data/pack; tests/acceptance/fixture-pack-cd.test.ts checks the fixture's side.
//
// Route /faq, reached from the footer link "FAQ". One <h2> per group (the pack's `ui.faq_group_<group>` text), in the order
// getting_started, privacy_safety, eligibility, documents, for_teachers, for_families, accessibility; one element per question with
// data-testid `faq-<faq_id>` and data-group; the question text is the tap target (a <details> summary); the open item shows the answer
// and a button "Hear this answer". Opening an item speaks the answer as ONE utterance: the pack's spoken_text, never stitched (VOI-3).
// The fixture's answers are "FIXTURE answer: ..." sentences in the pack; the Hindi pack renders every sentence as
// "FIXTURE हिन्दी पाठ: <english>".
import type { Page } from '@playwright/test';
import { expect, networkOff, startPreview, test, waitForOfflineShell } from './support/harness';
import { spokenLines, spyOnVoice } from './support/flow';
import { PACK_TWO, chooseLanguageAndDistrictTwo, faqOf, itemsOf } from './support/discover';

const GROUPS = ['getting_started', 'privacy_safety', 'eligibility', 'documents', 'for_teachers', 'for_families', 'accessibility'];
const REQUIRED = ['data_safe', 'why_category_income', 'forgot_pin', 'is_official', 'works_offline'].map((id) => `faq_fixture_${id}`);
const STOPPED_SERVER_PORT = 4178;

const en = itemsOf('en');
const hi = itemsOf('hi');
const faq = faqOf(PACK_TWO);
const textOf = (items: typeof en, key: string): string => {
  const item = items.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};

async function openFaq(page: Page, items: typeof en): Promise<void> {
  await page.getByRole('contentinfo').getByRole('link', { name: new RegExp(`^${textOf(items, 'ui.footer_faq')}$`, 'i') }).click();
  await expect(page.getByTestId(`faq-${faq[0]!.faq_id}`)).toBeVisible();
}

const item = (page: Page, id: string) => page.getByTestId(`faq-${id}`);
const answerLines = (lines: string[], answer: string): string[] => lines.filter((line) => line === answer);

test('[row 58] the FAQ has 15 to 20 questions in all seven groups, grouped under their headings, with the five required questions', async ({ page, pageErrors }) => {
  await chooseLanguageAndDistrictTwo(page);
  await openFaq(page, en);
  const shown = await page.locator('[data-testid^="faq-"]').evaluateAll((nodes) => nodes.map((n) => [n.getAttribute('data-testid') ?? '', n.getAttribute('data-group') ?? ''] as const));
  expect(shown.length).toBeGreaterThanOrEqual(15);
  expect(shown.length).toBeLessThanOrEqual(20);
  expect(shown.map(([id]) => id.replace(/^faq-/, '')), 'the pack\'s questions, in its sort order').toEqual(faq.map((f) => f.faq_id));
  for (const [id, group] of shown) expect(group, id).toBe(faq.find((f) => `faq-${f.faq_id}` === id)?.group);
  expect(new Set(shown.map(([, group]) => group)), 'all seven groups have a question').toEqual(new Set(GROUPS));
  const headings = await page.getByRole('main').getByRole('heading', { level: 2 }).evaluateAll((nodes) => nodes.map((n) => (n.textContent ?? '').trim()));
  expect(headings, 'one heading per group, in order').toEqual(GROUPS.map((group) => textOf(en, `ui.faq_group_${group}`)));
  for (const id of REQUIRED) {
    const entry = faq.find((f) => f.faq_id === id);
    expect(entry, `${id} is in the pack`).toBeTruthy();
    await expect(item(page, id)).toContainText(textOf(en, entry!.question_key));
  }
  expect(pageErrors).toEqual([]);
});

test('[row 58] every question has an English and a Hindi text, and the Hindi page shows each in Hindi', async ({ page }) => {
  for (const entry of faq) {
    for (const key of [entry.question_key, entry.answer_key]) {
      expect(textOf(en, key), key).not.toBe('');
      expect(textOf(hi, key), `${key} in Hindi`).not.toBe('');
      expect(textOf(hi, key), `${key} in Hindi differs from English`).not.toBe(textOf(en, key));
    }
  }
  await chooseLanguageAndDistrictTwo(page, 'hi');
  await openFaq(page, hi);
  for (const entry of faq) await expect(item(page, entry.faq_id), entry.faq_id).toContainText(textOf(hi, entry.question_key));
});

test('[row 58] tapping a question opens it and reads the whole answer aloud once; the button reads it again', async ({ page }) => {
  await spyOnVoice(page);
  await chooseLanguageAndDistrictTwo(page);
  await openFaq(page, en);
  for (const id of ['faq_fixture_data_safe', 'faq_fixture_works_offline']) {
    const entry = faq.find((f) => f.faq_id === id)!;
    const answer = en.get(entry.answer_key)!;
    const before = answerLines(await spokenLines(page), answer.spoken).length;
    await item(page, id).getByText(textOf(en, entry.question_key), { exact: true }).click();
    await expect(item(page, id)).toContainText(answer.text);
    await expect.poll(async () => answerLines(await spokenLines(page), answer.spoken).length, { message: `${id} is read aloud` }).toBe(before + 1);
    expect(answer.spoken, 'one whole sentence from the pack, not a stitched one').toBe(answer.text);
    await item(page, id).getByRole('button', { name: textOf(en, 'ui.faq_hear') }).click();
    await expect.poll(async () => answerLines(await spokenLines(page), answer.spoken).length).toBe(before + 2);
  }
});

test('[row 58] in Hindi the answer read aloud is the Hindi answer', async ({ page }) => {
  await spyOnVoice(page);
  await chooseLanguageAndDistrictTwo(page, 'hi');
  await openFaq(page, hi);
  const entry = faq.find((f) => f.faq_id === 'faq_fixture_forgot_pin')!;
  await item(page, entry.faq_id).getByText(textOf(hi, entry.question_key), { exact: true }).click();
  await expect.poll(async () => answerLines(await spokenLines(page), hi.get(entry.answer_key)!.spoken).length).toBe(1);
});

test('[row 58] with the network off the FAQ still opens after a reload and still reads aloud', async ({ context, page }) => {
  await spyOnVoice(page);
  await chooseLanguageAndDistrictTwo(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.reload();
  await openFaq(page, en);
  const entry = faq.find((f) => f.faq_id === 'faq_fixture_is_official')!;
  await item(page, entry.faq_id).getByText(textOf(en, entry.question_key), { exact: true }).click();
  await expect.poll(async () => answerLines(await spokenLines(page), en.get(entry.answer_key)!.spoken).length).toBe(1);
});

test('[row 58] with the preview server stopped the FAQ still opens after a reload and still reads aloud', async ({ page }) => {
  const server = await startPreview(STOPPED_SERVER_PORT);
  try {
    await spyOnVoice(page);
    await page.goto(`${server.url}/`);
    await page.getByTestId('language-en').click();
    await page.getByTestId('region-fixture_district_two').click();
    await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
    await waitForOfflineShell(page);
    await server.stop();
    await page.reload();
    await openFaq(page, en);
    const entry = faq.find((f) => f.faq_id === 'faq_fixture_data_safe')!;
    await item(page, entry.faq_id).getByText(textOf(en, entry.question_key), { exact: true }).click();
    await expect.poll(async () => answerLines(await spokenLines(page), en.get(entry.answer_key)!.spoken).length).toBe(1);
  } finally {
    await server.stop();
  }
});
