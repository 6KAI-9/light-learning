import { describe, expect, test } from 'vitest';
import { createLanguageBundle, type LanguageItem } from './index';

const item = (overrides: Partial<LanguageItem> & { key: string; text: string }): LanguageItem => ({
  category: 'ui',
  slots: [],
  speech: { spoken_text: overrides.text, no_number_text: '', audio: '', routes: ['device'] },
  review: { status: 'reviewed', reviewer_initials: 'FX', reviewed_on: '2026-11-20', source_hash: 'x' },
  placeholder: false,
  ...overrides,
});

const waitItem = item({
  key: 'cond.cond_age.step',
  category: 'gap_step',
  text: 'You turn 18 in {months} months.',
  slots: [{ name: 'months', kind: 'months' }],
  speech: {
    spoken_text: 'You turn 18 in {months} months.',
    no_number_text: 'You will be old enough soon. The time left is on the screen.',
    audio: 'audio/abc.mp3',
    routes: ['device', 'prerendered'],
  },
});

const bundle = (items: LanguageItem[], fallback: LanguageItem[] = []) =>
  createLanguageBundle({ packId: 'lang-en-v1', language: 'en', speechLang: 'en-IN', items, fallbackItems: fallback });

describe('text', () => {
  test('fills a slot with its value', () => {
    expect(bundle([waitItem]).text('cond.cond_age.step', { months: 7 })).toBe('You turn 18 in 7 months.');
  });

  test('never shows a raw slot when a value is missing', () => {
    expect(bundle([waitItem]).text('cond.cond_age.step')).toBe(
      'You will be old enough soon. The time left is on the screen.',
    );
  });

  test('uses the fallback language for an item this language lacks', () => {
    const english = item({ key: 'ui.next', text: 'Next' });
    expect(bundle([], [english]).text('ui.next')).toBe('Next');
  });

  test('marks a key that no pack has, instead of inventing words', () => {
    expect(bundle([]).text('ui.missing')).toBe('[ui.missing]');
  });
});

describe('spoken (VOI-1, VOI-3)', () => {
  test('device speech says the whole sentence with its number filled in', () => {
    expect(bundle([waitItem]).spoken('cond.cond_age.step', { months: 7 })).toEqual({
      key: 'cond.cond_age.step',
      lang: 'en-IN',
      deviceText: 'You turn 18 in 7 months.',
      clipUrl: '/packs/lang-en-v1/audio/abc.mp3',
      slotted: true,
    });
  });

  test('without the number, device speech falls back to the sentence that needs none', () => {
    expect(bundle([waitItem]).spoken('cond.cond_age.step').deviceText).toBe(
      'You will be old enough soon. The time left is on the screen.',
    );
  });

  test('an item with no device route offers only its clip', () => {
    const clipOnly = item({
      key: 'ui.hello',
      text: 'Hello',
      speech: { spoken_text: 'Hello.', no_number_text: '', audio: 'audio/h.mp3', routes: ['prerendered'] },
    });
    expect(bundle([clipOnly]).spoken('ui.hello')).toMatchObject({ deviceText: null, clipUrl: '/packs/lang-en-v1/audio/h.mp3' });
  });

  test('an item with no routes stays silent and the screen keeps its text', () => {
    const silent = item({
      key: 'ui.quiet',
      text: 'Quiet',
      speech: { spoken_text: '', no_number_text: '', audio: '', routes: [] },
    });
    expect(bundle([silent]).spoken('ui.quiet')).toMatchObject({ deviceText: null, clipUrl: null });
  });

  test('a fallback item is spoken in its own language, not the chosen one', () => {
    const english = item({ key: 'ui.next', text: 'Next' });
    const hindi = createLanguageBundle({
      packId: 'lang-hi-v1',
      language: 'hi',
      speechLang: 'hi-IN',
      items: [],
      fallbackItems: [english],
      fallbackPackId: 'lang-en-v1',
      fallbackSpeechLang: 'en-IN',
    });
    expect(hindi.spoken('ui.next').lang).toBe('en-IN');
  });
});
