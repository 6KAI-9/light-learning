// Context-aware voice prompts (VOX-1, row 52). The voice says what fits the moment: it never offers
// onboarding to someone who already has a profile. This file is pure choice: the state in, the pack
// items out. Every sentence is a whole pack item with 2 or 3 variants (VOI-3); the numbers in them are
// slots, said by the phone's own voice.
import type { SlotValues } from '../language';

export type VoxState = 'no_profiles' | 'locked' | 'incomplete' | 'complete';

export interface VoxInput {
  /** Profiles on this phone, and who (if anyone) is unlocked. */
  profileCount: number;
  student: {
    name: string;
    interviewComplete: boolean;
    matches: number;
    closingSoon: number;
    /** Whole days since the student's previous visit, or null when unknown. */
    daysAway: number | null;
  } | null;
}

export interface VoxLine {
  key: string;
  values?: SlotValues;
}

/** Most variants a state can have; a pack may carry 2 or 3 of them (VOX-1). */
export const MAX_VARIANTS = 3;

/** The pack items for each state: `<prefix>1`, `<prefix>2`, and `<prefix>3` when the pack has a third. */
const PREFIX: Record<VoxState | 'changed', string> = {
  no_profiles: 'ui.voice_new_',
  locked: 'ui.voice_pick_',
  incomplete: 'ui.voice_unfinished_',
  complete: 'ui.voice_complete_',
  changed: 'ui.voice_changed_',
};

export type HasItem = (key: string) => boolean;

/** How many variants the pack has for a state: the keys `<prefix>1`, `<prefix>2`, ... that exist in a row. */
export function variantCount(state: VoxState | 'changed', has: HasItem = () => true): number {
  let count = 0;
  while (count < MAX_VARIANTS && has(`${PREFIX[state]}${count + 1}`)) count += 1;
  return count;
}

/** A returning student who has been away this many days or more hears what changed. */
export const AWAY_DAYS = 7;

export function voxState(input: VoxInput): VoxState {
  if (input.student === null) return input.profileCount === 0 ? 'no_profiles' : 'locked';
  return input.student.interviewComplete ? 'complete' : 'incomplete';
}

/** The sentences for this moment, in order, from the variants the pack has. `variant` is 0-based and wraps, so any number is safe.
 *  A state the pack has no sentence for gives no lines: the voice says nothing rather than something that does not fit. */
export function voxLines(input: VoxInput, variant: number, has: HasItem = () => true): VoxLine[] {
  const state = voxState(input);
  const pick = (which: VoxState | 'changed'): string | null => {
    const count = variantCount(which, has);
    return count === 0 ? null : `${PREFIX[which]}${(((variant % count) + count) % count) + 1}`;
  };
  const { student } = input;
  const main = pick(state);
  if (!student) return main ? [{ key: main }] : [];
  const lines: VoxLine[] = [];
  if (main) {
    lines.push(
      state === 'incomplete'
        ? { key: main, values: { name: student.name } }
        : { key: main, values: { name: student.name, count: student.matches, closing: student.closingSoon } },
    );
  }
  const changed = pick('changed');
  if (main && changed && student.daysAway !== null && student.daysAway >= AWAY_DAYS) lines.push({ key: changed });
  return lines;
}

/** The first variant, for demo mode: runs are identical every time (DEM-1). */
export const DEMO_VARIANT = 0;

/** Rotates so the same sentence never plays twice in a row. `previous` is the variant used last time, or null. */
export function nextVariant(previous: number | null, count: number, demo: boolean): number {
  if (demo || count <= 1) return DEMO_VARIANT;
  return previous === null ? 0 : (previous + 1) % count;
}

/** The onboarding items: never requested for someone who already has a profile. */
export const ONBOARDING_KEYS: readonly string[] = ['ui.create_profile', 'ui.voice_new_1', 'ui.voice_new_2', 'ui.voice_new_3'];
