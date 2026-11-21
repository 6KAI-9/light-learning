// Row 52 (e2e half), VOX-1: context-aware voice prompts. The voice never repeats the onboarding lines to a student who
// already has a profile; the line it says follows the state (no profiles; profiles but none unlocked; unlocked with the
// interview unfinished; unlocked with it finished); variants rotate between visits; a prompt plays once per screen visit
// and never over another; a Mute button is on every screen and the choice is remembered per profile.
// Not covered here, and why: "back after 7+ days" and "variant fixed in demo mode" need a second clock and a demo switch the
// e2e build does not have (the app's unit test drives them); the state machine's choice in every state is the unit half.
// Expected sentences come from the fixture language pack (tests/fixtures/src/language.mjs, ui.voice_*), written by hand.
// The prompts are device speech in the fixture pack (no clip), so a spoken line is what the app asked the synthesiser to say.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, PIN_B, chooseLanguageAndRegion, enterPin, match, spokenLines, spyOnVoice } from './support/flow';
import {
  beginInterview,
  card,
  chooseMode,
  chooseWho,
  finishInterviewLikeAsha,
  firstStudent,
  overlappingLines,
  signUpStudent,
  spyOnVoiceTimed,
  switchLink,
} from './support/auth';

const items = (JSON.parse(readFileSync('tests/fixtures/packs/lang-en-v1/ui.json', 'utf8')) as { items: { key: string; text: string }[] }).items;
const text = (key: string): string => {
  const found = items.find((item) => item.key === key)?.text;
  if (!found) throw new Error(`no fixture sentence ${key}`);
  return found;
};
const group = (prefix: string): string[] => items.filter((item) => item.key.startsWith(prefix)).map((item) => item.text);
const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, slot: string) => String(values[slot] ?? `{${slot}}`));

const NEW = group('ui.voice_new_');
const PICK = group('ui.voice_pick_');
const UNFINISHED = group('ui.voice_unfinished_');
const COMPLETE = group('ui.voice_complete_');
const CHANGED = group('ui.voice_changed_');
const ALL_PROMPT_TEXTS = [...NEW, ...PICK, ...UNFINISHED, ...COMPLETE, ...CHANGED];
// What a student who already has a profile must never be told again: the welcome, and the sign-up steps' own prompts.
const ONBOARDING = [...NEW, text('ui.create_profile'), text('ui.choose_picture'), text('ui.first_name'), text('ui.choose_language'), text('ui.choose_region')];
// Hand-worked timing states (tests/fixtures/src/personas.mjs, TIMING_BY_LETTER): B, L and R close within 14 days.
const CLOSING_SOON = ['b', 'l', 'r'];

const heard = async (page: Page, candidates: string[]): Promise<string[]> => (await spokenLines(page)).filter((line) => candidates.includes(line));
const mute = (page: Page) => page.getByRole('button', { name: /^mute voice$/i });
const unmute = (page: Page) => page.getByRole('button', { name: /^unmute voice$/i });

async function toPicker(page: Page): Promise<void> {
  await page.goto('/');
  await expect(card(page)).toBeVisible();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
}

async function unlockAs(page: Page, name: string, pin: string): Promise<void> {
  await page.getByTestId(`profile-${name}`).click();
  await enterPin(page, pin);
  await expect(page.getByTestId('profile-name')).toHaveText(name);
}

test('[row 52] with no profile on the phone the voice welcomes the student and says to make a profile', async ({ page }) => {
  await spyOnVoice(page);
  await chooseLanguageAndRegion(page);
  await expect(card(page).getByLabel(/first name/i)).toBeVisible();
  await expect.poll(async () => (await heard(page, NEW)).length, { message: 'a welcome line from the "no profiles" state' }).toBe(1);
  expect(await heard(page, [...PICK, ...UNFINISHED, ...COMPLETE, ...CHANGED]), 'no returning-student line for a new student').toEqual([]);
});

test('[row 52] with profiles on the phone and none unlocked the voice says "welcome back, tap your picture and enter your PIN", once, and never the onboarding lines', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await toPicker(page);
  await expect.poll(async () => (await heard(page, PICK)).length, { message: 'the picker line' }).toBe(1);
  await page.waitForTimeout(1500);
  expect((await heard(page, PICK)).length, 'a prompt plays once per screen visit').toBe(1);
  expect(await heard(page, ONBOARDING), 'no onboarding line on the picker').toEqual([]);
});

test('[row 52] after unlocking with the interview unfinished the voice greets her by name and offers to finish the questions', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await toPicker(page);
  await unlockAs(page, 'Asha', PIN_A);
  const expected = UNFINISHED.map((template) => fill(template, { name: 'Asha' }));
  await expect.poll(async () => (await heard(page, expected)).length, { message: `one of: ${expected.join(' | ')}` }).toBe(1);
  expect(await heard(page, ONBOARDING), 'no onboarding line after logging in').toEqual([]);
  expect(await heard(page, COMPLETE.map((template) => fill(template, { name: 'Asha', count: 0, closing: 0 }))), 'not the finished-interview line').toEqual([]);
});

test('[row 52] after the interview is done the voice says her name, how many matches she has and how many close soon', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await beginInterview(page);
  await finishInterviewLikeAsha(page);
  await expect(page.getByTestId('matches')).toBeVisible();
  const letters = (await page.getByTestId('matches').locator('[data-testid^="match-opp_fixture_"]').evaluateAll((nodes) => nodes.map((node) => (node.getAttribute('data-testid') ?? '').slice(-1))));
  const shown = letters.length;
  const closing = letters.filter((letter) => CLOSING_SOON.includes(letter)).length;
  expect(shown, 'Asha has matches').toBeGreaterThan(0);

  await toPicker(page);
  await unlockAs(page, 'Asha', PIN_A);
  const expected = COMPLETE.map((template) => fill(template, { name: 'Asha', count: shown, closing }));
  await expect.poll(async () => (await heard(page, expected)).length, { message: `one of: ${expected.join(' | ')}` }).toBe(1);
  expect(await heard(page, [...UNFINISHED.map((template) => fill(template, { name: 'Asha' })), ...ONBOARDING]), 'neither "finish the questions" nor onboarding').toEqual([]);
});

test('[row 52] logging in an existing profile never requests an onboarding prompt, on any screen of the visit', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await beginInterview(page);
  await finishInterviewLikeAsha(page);
  await toPicker(page);
  await unlockAs(page, 'Asha', PIN_A);
  await page.getByTestId('open-matches').click();
  await expect(page.getByTestId('matches')).toBeVisible();
  await page.getByTestId(match('a')).click();
  await expect(page.getByTestId('opportunity-name')).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: /light learning/i }).click();
  await page.waitForTimeout(800);
  const lines = await spokenLines(page);
  for (const line of lines) expect(ONBOARDING, `"${line}" is an onboarding line`).not.toContain(line);
  expect(lines.length, 'the voice did speak on the way (matches, opportunity)').toBeGreaterThan(1);
});

test('[row 52] the line for a state rotates between visits: the same sentence is never said twice in a row', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  const said: string[] = [];
  for (let visit = 0; visit < 4; visit += 1) {
    await toPicker(page);
    await expect.poll(async () => (await heard(page, PICK)).length).toBe(1);
    said.push((await heard(page, PICK))[0] as string);
  }
  for (let index = 1; index < said.length; index += 1) {
    expect(said[index], `visit ${index + 1} repeats visit ${index}: ${said.join(' | ')}`).not.toBe(said[index - 1]);
  }
});

test('[row 52] a prompt does not play again when the screen re-renders (theme change, accessibility panel, resize)', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await toPicker(page);
  await expect.poll(async () => (await heard(page, PICK)).length).toBe(1);
  await page.getByRole('banner').getByRole('button', { name: /theme|dark|light mode/i }).first().click();
  await page.getByRole('banner').getByRole('button', { name: /accessibility/i }).first().click();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 400, height: 700 });
  await page.waitForTimeout(1500);
  expect((await heard(page, PICK)).length, 'one prompt for one visit').toBe(1);
});

test('[row 52] a prompt never starts while another is playing: quick taps through picker, PIN and home never overlap the voice lines', async ({ page }) => {
  await spyOnVoiceTimed(page, 1500);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await toPicker(page);
  await unlockAs(page, 'Asha', PIN_A); // taps straight through while the picker's line is still playing
  await page.waitForTimeout(500);
  const overlapping = (await overlappingLines(page)).filter((line) => ALL_PROMPT_TEXTS.some((template) => line === template || line.startsWith(template.split('{')[0] as string)));
  expect(overlapping, 'a voice prompt began while another utterance was still playing').toEqual([]);
});

test('[row 52] Mute is remembered per profile: muting Asha keeps her silent next time and leaves Bala\'s voice on', async ({ page }) => {
  await spyOnVoice(page);
  await firstStudent(page, { name: 'Asha', pin: PIN_A });
  await toPicker(page);
  await switchLink(page, 'newHere').click();
  await signUpStudent(page, { name: 'Bala', pin: PIN_B, avatar: 'avatar_tree', birth: '2008-07', stage: 'class_11' });

  await toPicker(page);
  await unlockAs(page, 'Asha', PIN_A);
  await expect(mute(page)).toBeVisible();
  await mute(page).click();
  await expect(unmute(page)).toBeVisible();
  const before = (await spokenLines(page)).length;
  await page.getByTestId('open-matches').click();
  await expect(page.getByTestId('matches')).toBeVisible();
  await page.waitForTimeout(800);
  expect((await spokenLines(page)).length, 'muted: nothing new is spoken on the matches screen').toBe(before);

  // Asha again: still muted, and no welcome-back line.
  await toPicker(page);
  await unlockAs(page, 'Asha', PIN_A);
  await expect(unmute(page)).toBeVisible();
  await page.waitForTimeout(800);
  expect(await heard(page, [...UNFINISHED.map((template) => fill(template, { name: 'Asha' }))]), 'muted: no welcome back').toEqual([]);

  // Bala: his own setting, voice on, and he is welcomed by name.
  await toPicker(page);
  await unlockAs(page, 'Bala', PIN_B);
  await expect(mute(page)).toBeVisible();
  const expected = UNFINISHED.map((template) => fill(template, { name: 'Bala' }));
  await expect.poll(async () => (await heard(page, expected)).length, { message: `one of: ${expected.join(' | ')}` }).toBe(1);
});

test('[row 52] a Mute button is on every screen of the student journey', async ({ page }) => {
  await spyOnVoice(page);
  await page.goto('/');
  await expect(mute(page).or(unmute(page)).first(), 'landing').toBeVisible();
  await chooseLanguageAndRegion(page);
  await expect(card(page).getByLabel(/first name/i)).toBeVisible();
  await expect(mute(page).or(unmute(page)).first(), 'sign-up details').toBeVisible();
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  const seen: [string, () => Promise<void>][] = [
    ['first screen after sign-up', async () => undefined],
    ['interview question', async () => beginInterview(page)],
    ['matches', async () => {
      await finishInterviewLikeAsha(page);
      await expect(page.getByTestId('matches')).toBeVisible();
    }],
    ['opportunity', async () => {
      await page.getByTestId(match('a')).click();
      await expect(page.getByTestId('opportunity-name')).toBeVisible();
    }],
    ['home', async () => {
      await toPicker(page);
      await unlockAs(page, 'Asha', PIN_A);
    }],
    ['family summary', async () => {
      await page.getByTestId('open-family').click();
      await expect(page.getByTestId('family-summary')).toBeVisible();
    }],
  ];
  for (const [name, reach] of seen) {
    await reach();
    await expect(mute(page).or(unmute(page)).first(), name).toBeVisible();
  }
});
