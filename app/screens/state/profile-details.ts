// The profile screen's data (PROF-1): the details a student can read and edit, the progress count, and the
// edits themselves. Date of birth, stage, district and relocation are the engine's own fields (ADR-0040 5), so
// changing one changes what matches; stream and languages are display details kept in the encrypted state.
import type { Answer, EvaluationResult, Instant } from '../../core';
import { appliedCount, type ProfileDetails, type ProfileState } from './profile-state';
import { pendingClassCode } from './class-join';

export const BIRTH_FIELD = 'f_birth_month';
export const STAGE_FIELD = 'f_education_stage';
export const DISTRICT_FIELD = 'f_district';
export const RELOCATE_FIELD = 'f_can_relocate';

export const STREAMS = ['science', 'commerce', 'arts', 'technical'] as const;
export type Stream = (typeof STREAMS)[number];
export const STREAM_TEXT: Record<Stream, string> = {
  science: 'Science',
  commerce: 'Commerce',
  arts: 'Arts and Humanities',
  technical: 'Technical (ITI, Polytechnic)',
};

const answered = (state: ProfileState, field: string): string | boolean | null => {
  const answer = state.input.answers[field];
  if (answer?.state !== 'answered') return null;
  return typeof answer.value === 'string' || typeof answer.value === 'boolean' ? answer.value : null;
};

/** The birth month and year as typed at sign-up (`YYYY-MM`), or null. */
export function birthOf(state: ProfileState): { year: string; month: string } | null {
  const value = answered(state, BIRTH_FIELD);
  const found = typeof value === 'string' ? /^(\d{4})-(\d{2})$/.exec(value) : null;
  return found ? { year: found[1] as string, month: found[2] as string } : null;
}

export const stageOf = (state: ProfileState): string | null => {
  const value = answered(state, STAGE_FIELD);
  return typeof value === 'string' ? value : null;
};

export const districtOf = (state: ProfileState): string | null => {
  const value = answered(state, DISTRICT_FIELD);
  return typeof value === 'string' ? value : null;
};

/** True or false once answered, null while it is unknown. */
export const relocateOf = (state: ProfileState): boolean | null => {
  const value = answered(state, RELOCATE_FIELD);
  return typeof value === 'boolean' ? value : null;
};

export interface Progress {
  done: number;
  total: number;
}

/** "4 of 9 steps done": each step is something the student has really done, read from their own state. */
export function progressOf(state: ProfileState, interviewDone: boolean, evaluation: EvaluationResult | null): Progress {
  const facts = state.facts;
  const steps = [
    true, // the profile exists
    facts.interview_started,
    interviewDone,
    evaluation !== null && evaluation.shown.length > 0,
    facts.pathway_opened,
    facts.checklist_ticked,
    facts.family_summary_played,
    state.consent !== undefined || pendingClassCode(state) !== null,
    appliedCount(state) > 0,
  ];
  return { done: steps.filter(Boolean).length, total: steps.length };
}

export interface ProfileEdit {
  /** `YYYY-MM`. */
  birth?: string;
  stage?: string;
  district?: string;
  /** `null` means "I do not know". */
  relocate?: boolean | null;
  stream?: string;
  languages?: string[];
}

const set = (state: ProfileState, field: string, answer: Answer): ProfileState => ({
  ...state,
  input: { ...state.input, answers: { ...state.input.answers, [field]: answer } },
});

/** Applies an edit. Only a field that really changed is written, so saving without a change leaves matching alone. */
export function applyProfileEdit(state: ProfileState, edit: ProfileEdit, now: Instant): ProfileState {
  let next = state;
  if (edit.birth !== undefined && edit.birth !== (birthOf(state) ? `${birthOf(state)?.year}-${birthOf(state)?.month}` : null)) {
    next = set(next, BIRTH_FIELD, { state: 'answered', value: edit.birth });
  }
  if (edit.stage !== undefined && edit.stage !== stageOf(state)) next = set(next, STAGE_FIELD, { state: 'answered', value: edit.stage });
  if (edit.district !== undefined && edit.district !== districtOf(state)) next = set(next, DISTRICT_FIELD, { state: 'answered', value: edit.district });
  if (edit.relocate !== undefined && edit.relocate !== relocateOf(state)) {
    next = set(next, RELOCATE_FIELD, edit.relocate === null ? { state: 'unknown' } : { state: 'answered', value: edit.relocate });
  }
  if (edit.stream !== undefined || edit.languages !== undefined) {
    const details: ProfileDetails = { ...next.details };
    if (edit.stream !== undefined) details.stream = edit.stream;
    if (edit.languages !== undefined) details.languages = edit.languages;
    next = { ...next, details };
  }
  return next === state ? state : { ...next, facts: { ...next.facts, last_active_at: now } };
}
