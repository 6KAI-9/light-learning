// "Download my data" (RIGHTS-1, row 66): the student's own profile as readable JSON: the details, every answer, which documents they
// have, what they have applied for and the consent they gave. It is the student's right of access, so it is complete in what the
// student told us and leaves out what only the app uses to run (the outbox, sync bookkeeping, the stuck tracker). Photo and recorded
// name are not in it. The file is not encrypted, so the screen warns first. Pure: it reads no clock; the time is passed in.
import type { Answer, Instant, PickerData } from '../../core';
import type { LoadedPack } from './content';
import { haveOf } from './doc-wallet';
import type { ProfileState } from './profile-state';

export interface DataExport {
  app: string;
  exported_at: Instant;
  /** What the student must know before sharing the file. */
  note: string;
  profile: { first_name: string; picture: string; details: ProfileState['details'] | null };
  answers: { field_id: string; state: Answer['state']; value?: unknown }[];
  documents: { document_id: string; have: 'yes' | 'no' | 'unknown' }[];
  tracker: { applied_opportunity_ids: string[]; heard_of_before: Record<string, boolean> };
  consent: ProfileState['consent'] | null;
  interest_cards: string[];
}

export const EXPORT_NOTE = 'This file is not protected by your PIN. Keep it somewhere only you can open.';

export function buildExport(profile: Pick<PickerData, 'first_name' | 'picture'>, state: ProfileState, pack: Pick<LoadedPack, 'opportunities'> | null, exportedAt: Instant): DataExport {
  const answers = Object.entries(state.input.answers)
    .flatMap(([field_id, answer]) => (answer ? [{ field_id, state: answer.state, ...(answer.state === 'answered' ? { value: answer.value } : {}) }] : []))
    .sort((a, b) => a.field_id.localeCompare(b.field_id));
  const documentIds = [...new Set((pack?.opportunities ?? []).flatMap((opportunity) => opportunity.documents.map((document) => document.document_id)))].sort();
  return {
    app: 'Light Learning',
    exported_at: exportedAt,
    note: EXPORT_NOTE,
    profile: { first_name: profile.first_name, picture: profile.picture, details: state.details ?? null },
    answers,
    documents: documentIds.map((document_id) => ({ document_id, have: haveOf(state.input, document_id) })),
    tracker: { applied_opportunity_ids: [...state.facts.applied_opportunity_ids], heard_of_before: { ...(state.heard ?? {}) } },
    consent: state.consent ?? null,
    interest_cards: [...state.input.interest_cards],
  };
}
