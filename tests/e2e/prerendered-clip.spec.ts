// VOI-1 tier 2 (row 19), ADR-0030: a pre-rendered MP3 clip really plays on a phone with no voice
// for the language, with the network off. The fixture Hindi pack ships MP3 clips (a silent, decodable
// file: never a voice); its first question is "clip only" (CONTRACTS §7.4). The assertion is that the
// media element reaches `playing` and its clock moves, not just that play() was called.
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { PIN_A, ashaWalk, chooseLanguageAndRegion, createProfile, question, spokenLines, spyOnVoice } from './support/flow';

interface ClipRecord {
  url: string;
  playing: boolean;
  time: number;
  error: string | null;
}

test('[row 19] a pre-rendered MP3 clip reaches playing offline when the phone has no voice for the language', async ({ context, page }) => {
  await spyOnVoice(page); // device speech has no voices, as on a stock phone without Hindi
  await page.addInitScript(() => {
    const store = window as unknown as { __media: ClipRecord[] };
    store.__media = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function track() {
      const entry: ClipRecord = { url: this.currentSrc || this.src, playing: false, time: 0, error: null };
      store.__media.push(entry);
      this.addEventListener('playing', () => {
        entry.playing = true;
      });
      this.addEventListener('timeupdate', () => {
        entry.time = Math.max(entry.time, this.currentTime);
      });
      this.addEventListener('error', () => {
        entry.error = this.error ? `code ${this.error.code}` : 'unknown';
      });
      return play.call(this);
    };
  });
  await chooseLanguageAndRegion(page, 'hi');
  await waitForOfflineShell(page);
  await expect(page.getByTestId('first-name')).toBeVisible();
  await networkOff(context, page);
  await createProfile(page, 'Asha', PIN_A);
  await page.getByTestId('start-interview').click();
  const first = question(ashaWalk[0]?.question_id ?? '');
  await expect(page.getByTestId('question')).toHaveAttribute('data-question', first.question_id);

  const records = () => page.evaluate(() => (window as unknown as { __media: ClipRecord[] }).__media);
  await expect.poll(async () => (await records()).some((r) => r.url.endsWith('.mp3') && r.playing), {
    message: 'the MP3 clip must reach the playing state',
    timeout: 5000,
  }).toBe(true);
  const clip = (await records()).find((r) => r.url.endsWith('.mp3'));
  expect(clip?.error).toBeNull();
  await expect.poll(async () => (await records()).find((r) => r.url.endsWith('.mp3'))?.time ?? 0).toBeGreaterThan(0);
  // The phone's own voice was never asked for this prompt (it is clip only).
  expect((await spokenLines(page)).some((line) => line.includes(first.prompt_en))).toBe(false);
});
