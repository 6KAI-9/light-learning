// The two demo students (DEM-1) come from the data pack's personas marked as demo. The phone reset
// makes them again with new profile IDs, so old `seq` values can never hide new events (CONTRACTS §6.7).
import type { Answer } from '../core';
import { createProfileState, type ProfileState } from '../screens/state/profile-state';

export interface PackPersona {
  persona_id: string;
  first_name: string;
  is_demo: boolean | string;
  answers: Record<string, Answer>;
}

/** The PIN of every demo profile. It is shown on the demo screen. */
export const DEMO_PIN = '1234';
export const DEMO_PICTURES = ['avatar_sun', 'avatar_tree'];
export const DEMO_STUDENTS = 2;

const isDemo = (persona: PackPersona): boolean => persona.is_demo === true || persona.is_demo === 'yes';

export interface DemoStudent {
  persona_id: string;
  first_name: string;
  picture: string;
  state: ProfileState;
}

/** Exactly two students, in the order the data pack lists them. Fewer than two means demo mode cannot start. */
export function demoStudents(personas: PackPersona[], district: string): DemoStudent[] | null {
  const chosen = personas.filter(isDemo).slice(0, DEMO_STUDENTS);
  if (chosen.length < DEMO_STUDENTS) return null;
  return chosen.map((persona, position) => {
    const base = createProfileState(district);
    return {
      persona_id: persona.persona_id,
      first_name: persona.first_name,
      picture: DEMO_PICTURES[position] ?? 'avatar_sun',
      state: { ...base, input: { ...base.input, answers: { ...base.input.answers, ...persona.answers }, interest_step_done: true } },
    };
  });
}
