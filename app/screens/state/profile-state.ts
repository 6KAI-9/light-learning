// The student's private state, kept inside the encrypted vault (PRO-2, CONTRACTS §1.9).
// Every change goes through one of these pure functions, then is sealed and saved.
import type { ConsentRecord } from './consent';
import type { Answer, GapTracker, ProfileInput, ProgressFacts, SyncEvent } from '../../core';
import type { A11ySettings } from '../shell/ui-settings';
import type { SharedResult, SyncErrorRecord } from './sync';

export interface ProfileState {
  schema_version: 1;
  input: ProfileInput;
  facts: ProgressFacts;
  /** Sync events waiting to be sent (CONTRACTS §5.4). Absent in states saved before the outbox existed. */
  outbox?: SyncEvent[];
  /** The latest consent choice and who made it. `granted_by` never leaves the phone (CONTRACTS §5.4). */
  consent?: ConsentRecord;
  /** "Have you heard of this before?" per opportunity (PTH-3). Stays on the phone, never synced (CONTRACTS §5.4). */
  heard?: Record<string, boolean>;
  /** When each gap was first seen, for the stuck flag (CONTRACTS §5.6). */
  gap_tracker?: GapTracker;
  /** What the server already has for each opportunity at the current consent level, so only changes are sent. */
  shared?: Record<string, SharedResult>;
  /** The newest progress snapshot queued, as JSON, so an unchanged one is not sent again. */
  last_snapshot?: string;
  /** Events the server refused for good (§5.7). Never sent anywhere. */
  sync_errors?: SyncErrorRecord[];
  /** The last `seq` given to an event of this profile. */
  last_seq?: number;
  /** This student's accessibility settings (A11Y-1). Kept in the vault, never synced. */
  ui?: A11ySettings;
  /** Deadline alerts the student has opened (NAV-1), as `<opportunity_id>-<kind>`. Stays on the phone, never synced. */
  alerts_read?: string[];
  /** Display details from the profile screen (PROF-1): never engine inputs, never synced (ADR-0040 5). */
  details?: ProfileDetails;
}

export interface ProfileDetails {
  stream?: string;
  languages?: string[];
}

const WHY_WE_ASK_ACK = 'f_why_we_ask_ack';

/** The details asked at sign-up (AUTH-2). They are the engine's own fields: editing one re-runs matching (PROF-1). */
export function createProfileState(district: string, details?: { birth: string; stage: string }): ProfileState {
  return {
    schema_version: 1,
    input: {
      answers: {
        f_district: { state: 'answered', value: district },
        ...(details ? { f_birth_month: { state: 'answered' as const, value: details.birth }, f_education_stage: { state: 'answered' as const, value: details.stage } } : {}),
      },
      interest_cards: [],
      interest_step_done: false,
    },
    facts: {
      interview_started: false,
      pathway_opened: false,
      checklist_ticked: false,
      applied_opportunity_ids: [],
      family_summary_played: false,
      last_active_at: null,
    },
  };
}

function withAnswer(state: ProfileState, fieldId: string, answer: Answer): ProfileInput {
  return { ...state.input, answers: { ...state.input.answers, [fieldId]: answer } };
}

export function recordAnswer(state: ProfileState, fieldId: string, answer: Answer, now: string): ProfileState {
  return {
    ...state,
    input: withAnswer(state, fieldId, answer),
    facts: { ...state.facts, interview_started: true, last_active_at: now },
  };
}

export function finishInterestStep(state: ProfileState, cards: string[], now: string): ProfileState {
  return {
    ...state,
    input: { ...state.input, interest_cards: cards, interest_step_done: true },
    facts: { ...state.facts, interview_started: true, last_active_at: now },
  };
}

export function acknowledgeWhyWeAsk(state: ProfileState, now: string): ProfileState {
  return recordAnswer(state, WHY_WE_ASK_ACK, { state: 'answered', value: true }, now);
}

export function setDocumentHeld(state: ProfileState, documentId: string, held: boolean, now: string): ProfileState {
  return {
    ...state,
    input: withAnswer(state, documentId, { state: 'answered', value: held }),
    facts: { ...state.facts, checklist_ticked: state.facts.checklist_ticked || held, last_active_at: now },
  };
}

export function documentHeld(state: ProfileState, documentId: string): boolean {
  const answer = state.input.answers[documentId];
  return answer?.state === 'answered' && answer.value === true;
}

export function setApplied(state: ProfileState, opportunityId: string, applied: boolean, now: string): ProfileState {
  const others = state.facts.applied_opportunity_ids.filter((id) => id !== opportunityId);
  return {
    ...state,
    facts: {
      ...state.facts,
      applied_opportunity_ids: applied ? [...others, opportunityId] : others,
      last_active_at: now,
    },
  };
}

export const hasApplied = (state: ProfileState, opportunityId: string): boolean =>
  state.facts.applied_opportunity_ids.includes(opportunityId);

export const appliedCount = (state: ProfileState): number => state.facts.applied_opportunity_ids.length;

export function markPathwayOpened(state: ProfileState, now: string): ProfileState {
  return { ...state, facts: { ...state.facts, pathway_opened: true, last_active_at: now } };
}

export function markFamilySummaryPlayed(state: ProfileState, now: string): ProfileState {
  return { ...state, facts: { ...state.facts, family_summary_played: true, last_active_at: now } };
}

/** The student's answer to "have you heard of this before?", or null when not asked yet (PTH-3). */
export const heardAnswer = (state: ProfileState, opportunityId: string): boolean | null => state.heard?.[opportunityId] ?? null;

export function setHeard(state: ProfileState, opportunityId: string, heard: boolean, now: string): ProfileState {
  return { ...state, heard: { ...state.heard, [opportunityId]: heard }, facts: { ...state.facts, last_active_at: now } };
}

/** Of the matches the student answered for, how many were new to them. */
export function heardTally(state: ProfileState, opportunityIds: string[]): { answered: number; new_to_you: number } {
  const answers = opportunityIds.map((id) => heardAnswer(state, id)).filter((answer): answer is boolean => answer !== null);
  return { answered: answers.length, new_to_you: answers.filter((heard) => !heard).length };
}
