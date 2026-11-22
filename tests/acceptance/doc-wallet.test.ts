// DOCS-1 (row 61), acceptance half: the document wallet and its "biggest unlock" card. The count must equal what a fresh engine run
// returns with that document set to "have", for every persona of every pack (FEATURES_V3 DOCS-1 acceptance). The pure module is
// app/screens/state/doc-wallet.ts (interface in docs/reviews/v3-should-docs.md). Expected values are of two kinds, neither taken
// from the module's own output:
//   1. A hand-worked table for the fixture personas (worked from the conditions in tests/fixtures/src/opportunities.mjs).
//   2. A property: the engine's own fresh run on a copy of the profile with the document answered "have".
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities, type DataPack, type ProfileInput } from '../../app/core';
import { findPersonaPacks, loadPack, type Persona } from '../data/personas/runner';
import { buildWallet } from '../../app/screens/state/doc-wallet';

const ROOT = path.resolve('.');
const packDirs = findPersonaPacks([path.join(ROOT, 'data/packs'), path.join(ROOT, 'tests/fixtures/packs')]);
const loaded = packDirs.map((dir) => loadPack(dir));
const NOW = (pack: DataPack & { manifest: { demo_clock?: string } }): string => pack.manifest.demo_clock ?? '2026-11-23T11:00:00+05:30';

const profileOf = (persona: Persona): ProfileInput => ({
  answers: persona.answers,
  interest_cards: persona.interest_cards,
  interest_step_done: persona.interest_step_done,
});
const eligibleIds = (profile: ProfileInput, pack: DataPack, now: string): string[] =>
  evaluateOpportunities(profile, pack, now).results.filter((r) => r.visible && r.status === 'eligible').map((r) => r.opportunity_id);

/** What the spec says the wallet lists: the documents of the Eligible and Near matches, in pack order, once each. */
function walletScope(profile: ProfileInput, pack: DataPack, now: string): Map<string, string[]> {
  const result = evaluateOpportunities(profile, pack, now);
  // A match hidden by the relocation filter (ENG, CONTRACTS 1.7) is not a match, so it is neither listed nor counted.
  const matched = new Set(result.results.filter((r) => r.visible && (r.status === 'eligible' || r.status === 'near')).map((r) => r.opportunity_id));
  const scope = new Map<string, string[]>();
  for (const opportunity of pack.opportunities) {
    if (!matched.has(opportunity.opportunity_id)) continue;
    for (const document of opportunity.documents) scope.set(document.document_id, [...(scope.get(document.document_id) ?? []), opportunity.opportunity_id]);
  }
  return scope;
}

describe('[row 61] the wallet lists the documents of the Eligible and Near matches, with who needs each and whether the student has it', () => {
  for (const { pack, personas, dir } of loaded) {
    for (const persona of personas) {
      test(`${path.basename(dir)} ${persona.persona_id}`, () => {
        const now = NOW(pack as never);
        const profile = profileOf(persona);
        const wallet = buildWallet(profile, pack, now);
        const scope = walletScope(profile, pack, now);
        expect(wallet.documents.map((d) => d.document_id)).toEqual([...scope.keys()]);
        for (const document of wallet.documents) {
          expect(document.needed_by, document.document_id).toEqual(scope.get(document.document_id));
          const answer = profile.answers[document.document_id];
          const have = answer?.state === 'answered' && answer.value === true ? 'yes' : answer?.state === 'answered' && answer.value === false ? 'no' : 'unknown';
          expect(document.have, document.document_id).toBe(have);
        }
      });
    }
  }
});

describe('[row 61] the "biggest unlock" count equals a fresh engine run with that document set to "have", across every persona', () => {
  for (const { pack, personas, dir } of loaded) {
    for (const persona of personas) {
      test(`${path.basename(dir)} ${persona.persona_id}`, () => {
        const now = NOW(pack as never);
        const profile = profileOf(persona);
        const before = JSON.stringify(profile);
        const wallet = buildWallet(profile, pack, now);
        expect(JSON.stringify(profile), 'the wallet never changes the stored profile').toBe(before);

        const alreadyEligible = new Set(eligibleIds(profile, pack, now));
        const unlocked = new Map<string, string[]>();
        for (const [documentId] of walletScope(profile, pack, now)) {
          const answer = profile.answers[documentId];
          if (answer?.state === 'answered' && answer.value === true) continue; // already have it: nothing to unlock
          const withDocument: ProfileInput = { ...profile, answers: { ...profile.answers, [documentId]: { state: 'answered', value: true } } };
          unlocked.set(documentId, eligibleIds(withDocument, pack, now).filter((id) => !alreadyEligible.has(id)));
        }
        const best = Math.max(0, ...[...unlocked.values()].map((ids) => ids.length));
        if (best === 0) {
          expect(wallet.biggestUnlock, 'nothing moves to Eligible, so there is no card').toBeNull();
          return;
        }
        expect(wallet.biggestUnlock, 'a document moves opportunities to Eligible, so the card shows').not.toBeNull();
        const card = wallet.biggestUnlock!;
        expect(card.count, 'the count is the best any missing document does').toBe(best);
        expect(unlocked.get(card.document_id)?.length, 'and it is that document\'s own fresh-run count').toBe(best);
        expect([...card.opportunity_ids].sort()).toEqual([...(unlocked.get(card.document_id) ?? [])].sort());
      });
    }
  }
});

describe('[row 61] hand-worked fixture cases (worked from the conditions, not from the engine)', () => {
  // Asha, Chitra: B needs only a mark sheet, so the mark sheet moves B to Eligible; E still lacks an exam and a bank account.
  // Dev: his mark sheet answer is "prefer not to say" (unknown), so B is Need info; "have" makes B Eligible; E still lacks the exam.
  // Gita: PwD scholarship D and PwD seat E each have exactly one gap, the UDID card, so it moves both to Eligible.
  // Ira: the same gap, but she prefers not to say about disability, so that group stays unknown and D and E can only reach Need info.
  // Bharat: every gap he has is an action or an exam, no document. Hari, Esha, Ira: no missing document moves anything. Blank: no matches at all.
  const CASES: [string, string, string | null, string[]][] = [
    ['fixture_district_one-v1', 'per_fixture_asha', 'doc_fixture_marksheet', ['opp_fixture_b']],
    ['fixture_district_one-v1', 'per_fixture_chitra', 'doc_fixture_marksheet', ['opp_fixture_b']],
    ['fixture_district_one-v1', 'per_fixture_dev', 'doc_fixture_marksheet', ['opp_fixture_b']],
    ['fixture_district_one-v1', 'per_fixture_bharat', null, []],
    ['fixture_district_one-v1', 'per_fixture_blank', null, []],
    ['fixture_district_two-v1', 'per_fixture_two_gita', 'doc_udid_card', ['opp_fixture_two_d', 'opp_fixture_two_e']],
    ['fixture_district_two-v1', 'per_fixture_two_ira', null, []],
    ['fixture_district_two-v1', 'per_fixture_two_hari', null, []],
    ['fixture_district_two-v1', 'per_fixture_two_esha', null, []],
  ];
  test.each(CASES)('%s %s', (packId, personaId, documentId, ids) => {
    const found = loaded.find((l) => path.basename(l.dir) === packId)!;
    const persona = found.personas.find((p) => p.persona_id === personaId)!;
    const wallet = buildWallet(profileOf(persona), found.pack, NOW(found.pack as never));
    if (documentId === null) {
      expect(wallet.biggestUnlock).toBeNull();
      return;
    }
    expect(wallet.biggestUnlock?.document_id).toBe(documentId);
    expect(wallet.biggestUnlock?.count).toBe(ids.length);
    expect([...(wallet.biggestUnlock?.opportunity_ids ?? [])].sort()).toEqual(ids);
  });

  test('a wallet with no Eligible or Near match lists no document', () => {
    const found = loaded.find((l) => path.basename(l.dir) === 'fixture_district_one-v1')!;
    const blank = found.personas.find((p) => p.persona_id === 'per_fixture_blank')!;
    expect(buildWallet(profileOf(blank), found.pack, NOW(found.pack as never)).documents).toEqual([]);
  });
});
