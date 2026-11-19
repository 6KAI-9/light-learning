// Gaps the fault-injection check found in the P2 specs (docs/reviews/p2-student-flow.md):
// the status words next to each result (ENG-3), the "Ready offline" claim (APP-1, row 1), and the
// where-to-go sentence being playable in English (PTH-6, row 11). Expected words come from the
// fixture English language pack, which the data team's rules define, never from the app's output.
import { readFileSync } from 'node:fs';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { PIN_A, chooseLanguageAndRegion, createProfile, match, openMatch, opportunity, setUpAsha, spokenLines, spyOnVoice } from './support/flow';

const english = new Map(
  (JSON.parse(readFileSync('tests/fixtures/packs/lang-en-v1/ui.json', 'utf8')) as { items: { key: string; text: string }[] }).items.map((item) => [
    item.key,
    item.text,
  ]),
);
const word = (status: string): string => {
  const found = english.get(`ui.status_${status}`);
  if (!found) throw new Error(`no fixture word for ${status}`);
  return found;
};

test('[row 5] each result says its own status in words, on the list and on its screen, and never another status', async ({ context, page }) => {
  await setUpAsha(page);
  await waitForOfflineShell(page);
  await networkOff(context, page);
  // Asha: A is eligible, B is near (hand-worked cases, tests/fixtures/cases).
  const expected: [string, string][] = [
    ['a', 'eligible'],
    ['b', 'near'],
  ];
  for (const [letter, status] of expected) {
    const card = page.getByTestId(match(letter));
    await expect(card).toHaveAttribute('data-status', status);
    await expect(card).toContainText(word(status));
    for (const other of ['eligible', 'near', 'need_info', 'not_eligible'].filter((item) => item !== status)) {
      await expect(card).not.toContainText(word(other));
    }
  }
  for (const [letter, status] of expected) {
    await openMatch(page, letter);
    await expect(page.getByTestId('opportunity-status')).toContainText(word(status));
    await page.getByTestId('back').click();
  }
});

test('[row 1] "Ready offline" is not claimed while the files are still arriving, and is once they are in', async ({ context, page }) => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  // Hold every clip back, so the student's files cannot all be stored yet.
  await context.route('**/*.wav', async (route) => {
    await gate;
    await route.continue();
  });
  await chooseLanguageAndRegion(page);
  await expect(page.getByTestId('first-name')).toBeVisible();
  await createProfile(page, 'Asha', PIN_A);
  await expect(page.getByTestId('ready-offline')).toHaveCount(0);
  release();
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.reload();
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
});

test('[row 11] the where-to-go sentence has a play button that speaks the whole sentence', async ({ context, page }) => {
  await spyOnVoice(page);
  await setUpAsha(page);
  await waitForOfflineShell(page);
  await networkOff(context, page);
  await openMatch(page, 'a');
  await page.getByTestId('play-where-text').click();
  await expect.poll(() => spokenLines(page)).toContain(opportunity('a').where_text_en);
});
