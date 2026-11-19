import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities, type DataPack, type EvaluationResult } from '../../core';
import { createProfileState, setApplied, type ProfileState } from './profile-state';
import { applySyncResults, prepareOutbox, sendableEvents } from './sync';

const dir = 'tests/fixtures/packs/fixture_district_one-v1';
const read = <T>(file: string): T => JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as T;
const pack = {
  manifest: read('manifest.json'),
  opportunities: read<{ opportunities: DataPack['opportunities'] }>('opportunities.json').opportunities,
  questions: read<{ questions: DataPack['questions'] }>('questions.json').questions,
} as DataPack;
const asha = read<{ personas: (ProfileInput & { persona_id: string })[] }>('personas.json').personas.find((p) => p.persona_id === 'per_fixture_asha')!;
type ProfileInput = Parameters<typeof evaluateOpportunities>[0];
const NOW = '2026-11-23T11:00:00+05:30';
const who = { profile_id: '3f2b8c1e-5a47-4d0e-9c6a-1b2d3e4f5a6b' };
let counter = 0;
const newId = () => `00000000-0000-4000-8000-${String((counter += 1)).padStart(12, '0')}`;
const evaluation = evaluateOpportunities(asha, pack, NOW);
const flagged = new Set(pack.opportunities.filter((o) => o.sensitive).map((o) => o.opportunity_id));
const start = (): ProfileState => createProfileState('fixture_district_one');
const types = (state: ProfileState) => (state.outbox ?? []).map((event) => event.type);
const ids = (state: ProfileState, type: string) =>
  (state.outbox ?? []).filter((e) => e.type === type).map((e) => String(e.payload.opportunity_id));

describe('prepareOutbox (SYN-2, FAM-3)', () => {
  test('[row 14] queues one progress snapshot with counts, and no opportunity IDs at no consent', () => {
    const state = prepareOutbox(start(), who, evaluation, 'none', pack, NOW, newId);
    expect(types(state)).toEqual(['progress_snapshot']);
    expect(JSON.stringify(state.outbox)).not.toContain('opp_fixture');
  });

  test('[row 14] an unchanged snapshot is not queued twice, and an unsent one is replaced by the newer', () => {
    const once = prepareOutbox(start(), who, evaluation, 'none', pack, NOW, newId);
    expect(types(prepareOutbox(once, who, evaluation, 'none', pack, NOW, newId))).toEqual(['progress_snapshot']);
    const changed = { ...once, facts: { ...once.facts, pathway_opened: true } };
    const again = prepareOutbox(changed, who, evaluation, 'none', pack, NOW, newId);
    expect(types(again)).toEqual(['progress_snapshot']);
    expect((again.outbox ?? [])[0]?.payload.journey_stage).toBe('learn');
  });

  test('[row 15] basic consent shares unflagged results only; full adds the flagged ones', () => {
    const basic = prepareOutbox(start(), who, evaluation, 'basic', pack, NOW, newId);
    const basicIds = ids(basic, 'opportunity_result');
    expect(basicIds.length).toBeGreaterThan(0);
    expect(basicIds.filter((id) => flagged.has(id))).toEqual([]);
    const full = prepareOutbox(start(), who, evaluation, 'full', pack, NOW, newId);
    expect(ids(full, 'opportunity_result').length).toBeGreaterThan(basicIds.length);
  });

  test('[row 15] no consent queues no per-opportunity event at all', () => {
    expect(ids(prepareOutbox(start(), who, evaluation, 'none', pack, NOW, newId), 'opportunity_result')).toEqual([]);
  });

  test('[row 15] lowering consent forgets flagged records, and raising it sends them again', () => {
    const full = prepareOutbox(start(), who, evaluation, 'full', pack, NOW, newId);
    const sentAll = { ...full, outbox: [] };
    const lowered = prepareOutbox(sentAll, who, evaluation, 'basic', pack, NOW, newId);
    expect(Object.keys(lowered.shared ?? {}).filter((id) => flagged.has(id))).toEqual([]);
    expect(ids(lowered, 'opportunity_result')).toEqual([]);
    const raised = prepareOutbox({ ...lowered, outbox: [] }, who, evaluation, 'full', pack, NOW, newId);
    expect(ids(raised, 'opportunity_result').every((id) => flagged.has(id))).toBe(true);
    expect(ids(raised, 'opportunity_result').length).toBeGreaterThan(0);
  });

  test('[row 15] a result that stops being shareable is cleared once', () => {
    const basic = prepareOutbox(start(), who, evaluation, 'basic', pack, NOW, newId);
    const gone = ids(basic, 'opportunity_result')[0]!;
    const hidden: EvaluationResult = {
      ...evaluation,
      results: evaluation.results.map((r) => (r.opportunity_id === gone ? { ...r, status: 'not_eligible' } : r)),
    };
    const next = prepareOutbox({ ...basic, outbox: [] }, who, hidden, 'basic', pack, NOW, newId);
    expect(ids(next, 'opportunity_result_cleared')).toEqual([gone]);
    const after = prepareOutbox({ ...next, outbox: [] }, who, hidden, 'basic', pack, NOW, newId);
    expect(ids(after, 'opportunity_result_cleared')).toEqual([]);
  });

  test('[row 14] "I applied" queues an opportunity_applied event once consent allows it', () => {
    const target = ids(prepareOutbox(start(), who, evaluation, 'basic', pack, NOW, newId), 'opportunity_result')[0]!;
    const applied = setApplied(start(), target, true, NOW);
    expect(ids(prepareOutbox(applied, who, evaluation, 'basic', pack, NOW, newId), 'opportunity_applied')).toEqual([target]);
    expect(ids(prepareOutbox(applied, who, evaluation, 'none', pack, NOW, newId), 'opportunity_applied')).toEqual([]);
  });

  test('[row 14] events leave in seq order', () => {
    const state = prepareOutbox(start(), who, evaluation, 'full', pack, NOW, newId);
    const seqs = sendableEvents(state, 'full', pack).map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
  });
});

describe('applySyncResults (§5.7)', () => {
  const base = prepareOutbox(start(), who, evaluation, 'basic', pack, NOW, newId);
  const events = base.outbox ?? [];

  test('[row 14] accepted and duplicate leave the outbox', () => {
    const results = events.map((e, i) => ({ event_id: e.event_id, result: i % 2 ? ('duplicate' as const) : ('accepted' as const) }));
    const applied = applySyncResults(base, results, NOW);
    expect(applied.state.outbox).toEqual([]);
    expect(applied.accepted).toBe(events.length);
  });

  test('[row 14] a retryable refusal stays; a final one goes to the local log with its code', () => {
    const [a, b] = events;
    const applied = applySyncResults(
      base,
      [
        { event_id: a!.event_id, result: 'rejected', code: 'not_in_class', retryable: true },
        { event_id: b!.event_id, result: 'rejected', code: 'unknown_class_code', retryable: false },
      ],
      NOW,
    );
    expect((applied.state.outbox ?? []).map((e) => e.event_id)).toContain(a!.event_id);
    expect((applied.state.outbox ?? []).map((e) => e.event_id)).not.toContain(b!.event_id);
    expect(applied.state.sync_errors).toEqual([{ event_id: b!.event_id, type: b!.type, code: 'unknown_class_code', at: NOW }]);
    expect(applied.refused).toEqual(['unknown_class_code']);
  });

  test('[row 14] an event with no answer stays for the next try', () => {
    expect(applySyncResults(base, [], NOW).state.outbox).toHaveLength(events.length);
  });
});

describe('class code refusal (TCH-0)', () => {
  test('[row 17] an unknown class code is reported to the screen so the student can check it', () => {
    const joined = { ...start(), outbox: [{ event_id: newId(), profile_id: who.profile_id, type: 'class_joined', seq: 1, occurred_at: NOW, schema_version: 1, payload: { class_code: '999999', first_name: 'Asha' } }] };
    const applied = applySyncResults(joined, [{ event_id: joined.outbox[0]!.event_id, result: 'rejected', code: 'unknown_class_code', retryable: false }], NOW);
    expect(applied.refused).toContain('unknown_class_code');
    expect(applied.state.outbox).toEqual([]);
  });
});
