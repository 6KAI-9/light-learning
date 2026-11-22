// "My Documents" (DOCS-1, row 61): every document the student's Eligible and Near matches ask for, whether they have it, how many
// of those matches need it, and the "biggest unlock": the missing document that would turn the most matches Eligible.
// The unlock count is the engine's own answer: the engine is run again on a copy of the answers with that one document set to
// "have", so it can never differ from what the engine says once the student really has the document (ENG-2, ENG-4).
// Pure: no clock, no storage, and the stored profile is never changed.
import { evaluateOpportunities, type DataPack, type ProfileInput } from '../../core';

export type Have = 'yes' | 'no' | 'unknown';

export interface WalletDocument {
  document_id: string;
  name_key: string;
  where_key: string;
  /** The official source the pack cites for this document, when it has one. */
  source_url: string | null;
  /** "yes" is a tap on Have it, "no" a tap on Don't have it, "unknown" is no answer (or "prefer not to say"). */
  have: Have;
  /** The Eligible and Near matches that list this document, in pack order. */
  needed_by: string[];
}

export interface Unlock {
  document_id: string;
  count: number;
  /** Matches that are not Eligible now and are Eligible once the document is held. */
  opportunity_ids: string[];
}

export interface Wallet {
  documents: WalletDocument[];
  biggestUnlock: Unlock | null;
}

export function haveOf(input: ProfileInput, documentId: string): Have {
  const answer = input.answers[documentId];
  if (answer?.state !== 'answered') return 'unknown';
  return answer.value === true ? 'yes' : answer.value === false ? 'no' : 'unknown';
}

/** The input with one document set to "have it". The original is not changed. */
export function withDocument(input: ProfileInput, documentId: string): ProfileInput {
  return { ...input, answers: { ...input.answers, [documentId]: { state: 'answered', value: true } } };
}

const eligibleIds = (evaluation: ReturnType<typeof evaluateOpportunities>): Set<string> =>
  new Set(evaluation.results.filter((result) => result.visible && result.status === 'eligible').map((result) => result.opportunity_id));

/**
 * The documents of the Eligible and Near matches (ones the student can see), each once, in pack order, and the biggest unlock.
 * Every listed document the student does not hold is tried by a fresh engine run; the one that turns the most matches Eligible
 * wins, and a tie goes to the document ID that sorts first so the card never flickers. No card when no document moves anything.
 */
export function buildWallet(input: ProfileInput, pack: DataPack, now: string): Wallet {
  const evaluation = evaluateOpportunities(input, pack, now);
  const matched = new Set(evaluation.results.filter((result) => result.visible && (result.status === 'eligible' || result.status === 'near')).map((result) => result.opportunity_id));
  const wallet = new Map<string, WalletDocument>();
  for (const opportunity of pack.opportunities) {
    if (!matched.has(opportunity.opportunity_id)) continue;
    for (const document of opportunity.documents ?? []) {
      const known = wallet.get(document.document_id);
      if (known) {
        known.needed_by.push(opportunity.opportunity_id);
        continue;
      }
      // A loaded pack's documents carry their language keys and source; the bare engine type does not say so.
      const record = document as { name_key?: string; where_key?: string; source?: { url: string } };
      wallet.set(document.document_id, {
        document_id: document.document_id,
        name_key: record.name_key ?? `doc.${document.document_id}.name`,
        where_key: record.where_key ?? `doc.${document.document_id}.where`,
        source_url: record.source?.url ?? null,
        have: haveOf(input, document.document_id),
        needed_by: [opportunity.opportunity_id],
      });
    }
  }
  const before = eligibleIds(evaluation);
  let best: Unlock | null = null;
  for (const document of [...wallet.values()].filter((item) => item.have !== 'yes').sort((a, b) => a.document_id.localeCompare(b.document_id))) {
    const after = eligibleIds(evaluateOpportunities(withDocument(input, document.document_id), pack, now));
    const gained = [...after].filter((id) => !before.has(id));
    if (gained.length > (best?.count ?? 0)) best = { document_id: document.document_id, count: gained.length, opportunity_ids: gained };
  }
  return { documents: [...wallet.values()], biggestUnlock: best };
}
