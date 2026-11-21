import { describe, expect, test } from 'vitest';
import { DEFAULT_A11Y, parseA11y } from './ui-settings';

describe('parseA11y (A11Y-1)', () => {
  test('[row 45] anything unreadable falls back to the defaults', () => {
    expect(parseA11y(null)).toEqual(DEFAULT_A11Y);
    expect(parseA11y('x')).toEqual(DEFAULT_A11Y);
    expect(parseA11y({ textSize: 175, contrast: 'yes' })).toEqual(DEFAULT_A11Y);
  });

  test('[row 45] valid saved settings are kept', () => {
    const saved = { textSize: 150, contrast: true, reduceMotion: true, simple: true, readAloud: true, muted: false };
    expect(parseA11y(saved)).toEqual(saved);
  });

  test('[row 52] mute is kept with the rest of a student\'s settings, and an older save means not muted', () => {
    expect(parseA11y({ muted: true }).muted).toBe(true);
    expect(parseA11y({ textSize: 125 }).muted).toBe(false);
  });
});
