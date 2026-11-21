import { describe, expect, test } from 'vitest';
import { AWAY_DAYS, DEMO_VARIANT, MAX_VARIANTS, ONBOARDING_KEYS, nextVariant, variantCount, voxLines, voxState, type VoxInput } from './prompts';

const student = (change: Partial<NonNullable<VoxInput['student']>> = {}): VoxInput['student'] => ({
  name: 'Asha',
  interviewComplete: false,
  matches: 0,
  closingSoon: 0,
  daysAway: 1,
  ...change,
});

describe('which state the voice is in (VOX-1)', () => {
  test('[row 52] no profiles on the device', () => {
    expect(voxState({ profileCount: 0, student: null })).toBe('no_profiles');
  });
  test('[row 52] profiles exist but none is unlocked', () => {
    expect(voxState({ profileCount: 2, student: null })).toBe('locked');
  });
  test('[row 52] unlocked with the interview unfinished', () => {
    expect(voxState({ profileCount: 1, student: student() })).toBe('incomplete');
  });
  test('[row 52] unlocked with the interview finished', () => {
    expect(voxState({ profileCount: 1, student: student({ interviewComplete: true }) })).toBe('complete');
  });
});

describe('the prompt chosen for each state (VOX-1)', () => {
  test('[row 52] no profiles: the welcome that offers a profile', () => {
    expect(voxLines({ profileCount: 0, student: null }, 0)).toEqual([{ key: 'ui.voice_new_1' }]);
  });
  test('[row 52] profiles, none unlocked: welcome back, tap your picture. Never onboarding', () => {
    const lines = voxLines({ profileCount: 3, student: null }, 0);
    expect(lines).toEqual([{ key: 'ui.voice_pick_1' }]);
    for (const variant of [0, 1, 2, 3, 4, 5]) {
      for (const line of voxLines({ profileCount: 3, student: null }, variant)) expect(ONBOARDING_KEYS).not.toContain(line.key);
    }
  });
  test('[row 52] unlocked and incomplete: welcome back by name, finish a few more questions', () => {
    expect(voxLines({ profileCount: 1, student: student() }, 0)).toEqual([{ key: 'ui.voice_unfinished_1', values: { name: 'Asha' } }]);
  });
  test('[row 52] unlocked and complete: the name, the matches and how many close soon, as slot values', () => {
    expect(voxLines({ profileCount: 1, student: student({ interviewComplete: true, matches: 7, closingSoon: 4 }) }, 0)).toEqual([
      { key: 'ui.voice_complete_1', values: { name: 'Asha', count: 7, closing: 4 } },
    ]);
  });
  test('[row 52] after 7 or more days away, "here is what changed" follows the greeting', () => {
    const lines = voxLines({ profileCount: 1, student: student({ interviewComplete: true, daysAway: AWAY_DAYS }) }, 1);
    expect(lines.map((line) => line.key)).toEqual(['ui.voice_complete_2', 'ui.voice_changed_2']);
    const sooner = voxLines({ profileCount: 1, student: student({ interviewComplete: true, daysAway: AWAY_DAYS - 1 }) }, 1);
    expect(sooner.map((line) => line.key)).toEqual(['ui.voice_complete_2']);
  });
  test('[row 52] an unknown time away adds nothing', () => {
    expect(voxLines({ profileCount: 1, student: student({ daysAway: null }) }, 0)).toHaveLength(1);
  });
});

describe('variants (VOX-1)', () => {
  const twoEach = (key: string) => /_[12]$/.test(key);
  test('[row 52] a state has 2 or 3 variants, as many as the pack carries', () => {
    expect(variantCount('locked', twoEach)).toBe(2);
    expect(variantCount('locked')).toBe(MAX_VARIANTS);
    expect(variantCount('locked', () => false)).toBe(0);
    for (const state of ['no_profiles', 'locked', 'incomplete', 'complete', 'changed'] as const) {
      expect([2, 3]).toContain(variantCount(state));
    }
  });
  test('[row 52] rotate, and never repeat the same sentence back to back', () => {
    for (const count of [2, 3]) {
      let last: number | null = null;
      for (let visit = 0; visit < 8; visit += 1) {
        const next = nextVariant(last, count, false);
        expect(next).not.toBe(last);
        expect(next).toBeLessThan(count);
        last = next;
      }
    }
  });
  test('[row 52] in demo mode the variant is fixed, so every run is identical', () => {
    expect(nextVariant(null, 3, true)).toBe(DEMO_VARIANT);
    expect(nextVariant(2, 3, true)).toBe(DEMO_VARIANT);
    expect(nextVariant(0, 2, true)).toBe(DEMO_VARIANT);
  });
  test('[row 52] a variant number beyond the list wraps instead of failing', () => {
    expect(voxLines({ profileCount: 0, student: null }, 7, twoEach)[0]?.key).toBe('ui.voice_new_2');
    expect(voxLines({ profileCount: 0, student: null }, -1, twoEach)[0]?.key).toBe('ui.voice_new_2');
  });
  test('[row 52] a pack with no sentence for the moment gives no lines, never a wrong one', () => {
    expect(voxLines({ profileCount: 2, student: null }, 0, () => false)).toEqual([]);
    expect(voxLines({ profileCount: 1, student: student({ interviewComplete: true, daysAway: 30 }) }, 0, (key) => key.startsWith('ui.voice_changed_'))).toEqual([]);
  });
});
