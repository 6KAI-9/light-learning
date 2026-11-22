// NAV-4 (row 65): the "How we decide" page works offline and its example rule shows a quote verbatim from the pack with the pack's own
// source link; it explains, in plain words and in this order, where the rules come from, that two people check each, what "Near" and
// "Need info" mean, what the AI does and does not do, and what stays on the phone (FEATURES_V3 NAV-4).
// Route /how-we-decide, reached from the footer link "How we decide". The example is a real condition of the active pack, named by
// data-condition; its quote and link are compared with the pack's own record of that condition, never with a value typed here.
// Official quotes are never translated (ENG-5): the Hindi page shows the same quote, without the fixture's Hindi marker.
import type { Page } from '@playwright/test';
import { expect, networkOff, startPreview, test, waitForOfflineShell } from './support/harness';
import { chooseLanguageAndRegion, opportunities } from './support/flow';
import { itemsOf } from './support/discover';

const en = itemsOf('en');
const hi = itemsOf('hi');
const STOPPED_SERVER_PORT = 4179;
const textOf = (items: typeof en, key: string): string => {
  const item = items.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};
/** The page's headings in the order FEATURES_V3 NAV-4 lists the content, with the example after the sources. */
const SECTIONS: [string, string[]][] = [
  ['ui.hd_sources_title', ['ui.hd_sources_text']],
  ['ui.hd_example_title', ['ui.hd_example_intro']],
  ['ui.hd_verify_title', ['ui.hd_verify_text']],
  ['ui.hd_words_title', ['ui.hd_near_text', 'ui.hd_need_info_text']],
  ['ui.hd_ai_title', ['ui.hd_ai_text']],
  ['ui.hd_phone_title', ['ui.hd_phone_text']],
];
const conditions = opportunities.flatMap((o) => o.conditions);

async function openPage(page: Page, items: typeof en): Promise<void> {
  await page.getByRole('contentinfo').getByRole('link', { name: new RegExp(`^${textOf(items, 'ui.footer_how')}$`, 'i') }).click();
  await expect(page.getByRole('heading', { level: 1, name: textOf(items, 'ui.hd_title') })).toBeVisible();
}

async function expectWholePage(page: Page, items: typeof en): Promise<void> {
  const headings = await page.getByRole('main').getByRole('heading', { level: 2 }).evaluateAll((nodes) => nodes.map((n) => (n.textContent ?? '').trim()));
  expect(headings, 'the sections, in order').toEqual(SECTIONS.map(([title]) => textOf(items, title)));
  for (const [, texts] of SECTIONS) for (const key of texts) await expect(page.getByRole('main'), key).toContainText(textOf(items, key));
}

/** The example, checked against the pack's own condition. */
async function expectExampleFromPack(page: Page, items: typeof en, wantedQuote?: (packQuote: string) => string): Promise<string> {
  const example = page.getByTestId('how-example');
  await expect(example).toBeVisible();
  const id = (await example.getAttribute('data-condition')) ?? '';
  const condition = conditions.find((c) => c.condition_id === id);
  expect(condition, `the example names a real condition of the pack (${id})`).toBeTruthy();
  await expect(example.getByTestId('how-quote'), 'the quote is the pack\'s, word for word').toHaveText(wantedQuote ? wantedQuote(condition!.source.quote) : condition!.source.quote);
  const link = example.getByTestId('how-source');
  expect(await link.getAttribute('href'), 'the link is the pack\'s source for that rule').toBe(condition!.source.url);
  // The quote is never translated (ENG-5); the link's label is an ordinary pack item in the page's language.
  await expect(link).toHaveAccessibleName(textOf(items, 'ui.official_source'));
  return id;
}

test('[row 65] the page explains the five things in order, and its example rule is a real pack condition with its quote and source link', async ({ page, pageErrors }) => {
  await chooseLanguageAndRegion(page);
  await openPage(page, en);
  await expectWholePage(page, en);
  await expectExampleFromPack(page, en);
  expect(pageErrors).toEqual([]);
});

test('[row 65] the quote is never translated: the Hindi page shows the same quote and link', async ({ page }) => {
  await chooseLanguageAndRegion(page, 'hi');
  await openPage(page, hi);
  await expectWholePage(page, hi);
  const quote = await page.getByTestId('how-quote').textContent();
  expect(quote ?? '', 'no Hindi marker in an official quote').not.toContain('FIXTURE हिन्दी पाठ');
  await expectExampleFromPack(page, hi);
});

test('[row 65] with the network off the page still opens after a reload, with its example', async ({ context, page }) => {
  await chooseLanguageAndRegion(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.reload();
  await openPage(page, en);
  await expectWholePage(page, en);
  await expectExampleFromPack(page, en);
});

test('[row 65] with the preview server stopped the page still opens after a reload, with its example', async ({ page }) => {
  const server = await startPreview(STOPPED_SERVER_PORT);
  try {
    await page.goto(`${server.url}/`);
    await page.getByTestId('language-en').click();
    await page.getByTestId('region-fixture_district_one').click();
    await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
    await waitForOfflineShell(page);
    await server.stop();
    await page.reload();
    await openPage(page, en);
    await expectWholePage(page, en);
    await expectExampleFromPack(page, en);
  } finally {
    await server.stop();
  }
});
