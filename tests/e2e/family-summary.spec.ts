// FAM-1 (row 12): the family summary plays in full offline in English and in Hindi, in a language the
// family chooses (it may differ from the student's), and opens with the student's name.
// Expected sentences are the fixture's own English summary sentences (tests/fixtures/src/language.mjs)
// with Asha's name filled in, plus the fixture's Hindi marker. The top match is A, from the hand-worked
// ranking (tests/fixtures/cases/ranking.json: A is first and eligible for Asha). Whole sentences only (VOI-3).
import { expect, test } from './support/harness';
import { spokenLines, spyOnVoice } from './support/flow';
import { openFamilyOffline, summaryLines } from './support/family';

const HI = 'FIXTURE हिन्दी पाठ: ';
const FAMILY: [string, (english: string) => string][] = [
  ['en', (english) => english],
  ['hi', (english) => `${HI}${english}`],
];

for (const [language, said] of FAMILY) {
  test(`[row 12] the family summary plays in full, offline, in ${language}: it opens with Asha's name and each sentence is spoken whole`, async ({ context, page }) => {
    await spyOnVoice(page);
    await openFamilyOffline(context, page);
    await page.getByTestId(`family-language-${language}`).click();
    await expect(page.getByTestId('family-summary')).toHaveAttribute('data-language', language);
    // The family's pack loads after the tap, so wait for its text before reading the sentences.
    await expect.poll(async () => (await summaryLines(page))[0]).toBe(said('Asha has looked at what they can do next.'));
    const shown = await summaryLines(page);
    expect(shown[0]).toBe(said('Asha has looked at what they can do next.'));
    expect(shown[0]).toContain('Asha');
    // Opportunity names are language items too, so the family hears the name in its own language.
    expect(shown[1]).toBe(said(`The best match is ${said('FIXTURE Scholarship A')}.`));
    expect(shown).toContain(said('The next step is to collect the documents.'));
    expect(shown[shown.length - 1]).toBe(said('Please help Asha with this step.'));

    // Screen prompts spoken on arrival are not part of the summary, so count from the tap.
    const before = (await spokenLines(page)).length;
    await page.getByTestId('family-play').click();
    // Every sentence, in order, each as its own utterance; nothing joined (VOI-3).
    await expect.poll(async () => (await spokenLines(page)).length - before, { timeout: 15_000 }).toBe(shown.length);
    expect((await spokenLines(page)).slice(before)).toEqual(shown);
    // It ran to the end, so the screen is ready to play again.
    await expect(page.getByTestId('family-play')).toBeEnabled();
  });
}

test('[row 12] a family language that is not on the phone says so, and nothing is played in the wrong language', async ({ context, page }) => {
  await spyOnVoice(page);
  await openFamilyOffline(context, page);
  // The stub language is not bundled and was never downloaded, so offline it cannot load (LNG-4: say so honestly).
  await page.getByTestId('family-language-qaa').click();
  await expect(page.getByTestId('family-language-missing')).toBeVisible();
  await expect(page.getByTestId('family-play')).toBeDisabled();
  expect(await spokenLines(page)).not.toContain('Asha has looked at what they can do next.');
});
