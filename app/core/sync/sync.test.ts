import { describe, expect, test } from 'vitest';
import { buildProgressSnapshot, journeyStage, updateGapTracker, type ProgressFacts } from './progress';
import { eventAllowedForSync, type ConsentLevel, type SyncEvent } from './payload';
import { DEMO_NOW } from '../clock';
import { evaluateOpportunities } from '../engine/evaluate';
import { answered, ashaProfile, fixturePack } from '../testing/fixture-pack';

const pack = fixturePack();
const evaluation = evaluateOpportunities(ashaProfile(), pack, DEMO_NOW);
const facts = (over: Partial<ProgressFacts> = {}): ProgressFacts => ({
  interview_started: true,
  pathway_opened: false,
  checklist_ticked: false,
  applied_opportunity_ids: [],
  family_summary_played: false,
  last_active_at: DEMO_NOW,
  ...over,
});
const EMPTY = { gaps: {} };
const PLAIN = 'opp_fixture_a';
const FLAGGED = 'opp_fixture_h';

function event(type: string, payload: Record<string, unknown>, extra: Record<string, unknown> = {}): SyncEvent {
  return {
    event_id: '123e4567-e89b-42d3-a456-426614174000',
    profile_id: '123e4567-e89b-42d3-a456-426614174001',
    type,
    seq: 1,
    occurred_at: DEMO_NOW,
    schema_version: 1,
    payload,
    ...extra,
  } as SyncEvent;
}
const snapshot = () => buildProgressSnapshot(evaluation, facts(), EMPTY, DEMO_NOW);
const result = (id: string) => event('opportunity_result', { opportunity_id: id, status: 'eligible', gaps: [] });
const reason = (e: SyncEvent, level: ConsentLevel) => {
  const verdict = eventAllowedForSync(e, level, pack);
  return verdict.allowed ? 'allowed' : verdict.reason;
};

describe('journey stage (§5.3)', () => {
  test.each<[Partial<ProgressFacts>, string]>([
    [{}, 'discover'],
    [{ interview_started: false }, 'discover'],
    [{ pathway_opened: true }, 'learn'],
    [{ checklist_ticked: true }, 'apply'],
    [{ applied_opportunity_ids: [PLAIN] }, 'apply'],
    [{ family_summary_played: true }, 'family'],
    [{ pathway_opened: true, checklist_ticked: true, family_summary_played: true }, 'family'],
  ])('%j gives %s', (over, expected) => {
    expect(journeyStage(facts(over))).toBe(expected);
  });
});

describe('stuck flag from gap age (TCH-1, §5.6)', () => {
  const at = (days: number, seconds = 0) =>
    new Date(Date.parse(DEMO_NOW) + days * 86_400_000 + seconds * 1000).toISOString();

  test('records each gap of a visible near opportunity, and no others', () => {
    const { tracker, near_gap_stuck } = updateGapTracker(EMPTY, evaluation, DEMO_NOW);
    expect(near_gap_stuck).toBe(false);
    expect(tracker.gaps).toEqual({
      opp_fixture_b: { cond_b2: DEMO_NOW },
      opp_fixture_c: { cond_c2: DEMO_NOW, cond_c3: DEMO_NOW },
      opp_fixture_d: { cond_d2: DEMO_NOW },
      opp_fixture_o: { cond_o2: DEMO_NOW },
    });
  });

  test('turns stuck at exactly 7 days and not one second before', () => {
    const { tracker } = updateGapTracker(EMPTY, evaluation, DEMO_NOW);
    expect(updateGapTracker(tracker, evaluation, at(7, -1)).near_gap_stuck).toBe(false);
    const later = updateGapTracker(tracker, evaluation, at(7));
    expect(later.near_gap_stuck).toBe(true);
    expect(later.tracker.gaps.opp_fixture_b?.cond_b2).toBe(DEMO_NOW);
  });

  test('a gap that closes is forgotten, so reopening starts the count again', () => {
    const { tracker } = updateGapTracker(EMPTY, evaluation, DEMO_NOW);
    const profile = ashaProfile();
    profile.answers.doc_fixture_plain = answered(true);
    const closed = updateGapTracker(tracker, evaluateOpportunities(profile, pack, DEMO_NOW), at(1));
    expect(closed.tracker.gaps).not.toHaveProperty('opp_fixture_b');
    const reopened = updateGapTracker(closed.tracker, evaluation, at(8));
    expect(reopened.tracker.gaps.opp_fixture_b?.cond_b2).toBe(at(8));
  });

  test('a near opportunity hidden by the relocation filter does not count', () => {
    const moved = fixturePack();
    moved.opportunities = moved.opportunities.map((o) =>
      o.opportunity_id === 'opp_fixture_b' ? { ...o, needs_relocation: true } : o,
    );
    const profile = ashaProfile();
    profile.answers.f_can_relocate = answered(false);
    const { tracker } = updateGapTracker(EMPTY, evaluateOpportunities(profile, moved, DEMO_NOW), DEMO_NOW);
    expect(tracker.gaps).not.toHaveProperty('opp_fixture_b');
  });
});

describe('[row 15] the default snapshot carries totals only (SYN-2)', () => {
  test('it has exactly the permitted fields and values', () => {
    const payload = buildProgressSnapshot(
      evaluation,
      facts({ applied_opportunity_ids: [PLAIN, FLAGGED, PLAIN], pathway_opened: true }),
      EMPTY,
      DEMO_NOW,
    );
    expect(payload).toEqual({
      journey_stage: 'apply',
      counts: { eligible: 5, near: 4, need_info: 3, not_eligible: 3 },
      applied_total: 2,
      near_gap_stuck: false,
      last_active_at: DEMO_NOW,
    });
  });

  test('no opportunity, condition or document ID appears in it', () => {
    const body = JSON.stringify(
      buildProgressSnapshot(evaluation, facts({ applied_opportunity_ids: [FLAGGED] }), EMPTY, DEMO_NOW),
    );
    expect(body).not.toMatch(/opp_|cond_|doc_/);
  });

  test('with no recorded activity, last-active falls back to the injected clock', () => {
    expect(buildProgressSnapshot(evaluation, facts({ last_active_at: null }), EMPTY, DEMO_NOW).last_active_at).toBe(DEMO_NOW);
  });

  test('stuck comes from the tracker and the injected clock', () => {
    const { tracker } = updateGapTracker(EMPTY, evaluation, '2026-11-16T11:00:00+05:30');
    expect(buildProgressSnapshot(evaluation, facts(), tracker, DEMO_NOW).near_gap_stuck).toBe(true);
  });
});

describe('[row 15] what each consent level lets through (SYN-2, FAM-3, §5.4, §5.5)', () => {
  test.each<ConsentLevel>(['none', 'basic', 'full'])('default events pass at level %s', (level) => {
    expect(reason(event('class_joined', { class_code: '123456', first_name: 'Asha' }), level)).toBe('allowed');
    expect(reason(event('progress_snapshot', { ...snapshot() }), level)).toBe('allowed');
    expect(reason(event('consent_recorded', { level: 'basic', notice_key: 'consent.basic.notice' }), level)).toBe('allowed');
  });

  const perOpportunity = (id: string) => [
    result(id),
    event('opportunity_applied', { opportunity_id: id, applied: true }),
    event('opportunity_result_cleared', { opportunity_id: id }),
  ];

  test('with no consent, no per-opportunity event passes', () => {
    for (const e of [...perOpportunity(PLAIN), ...perOpportunity(FLAGGED)]) {
      expect(reason(e, 'none'), e.type).toBe('consent_required');
    }
  });

  test('basic consent passes unflagged opportunities and refuses flagged ones', () => {
    for (const e of perOpportunity(PLAIN)) expect(reason(e, 'basic'), e.type).toBe('allowed');
    for (const e of perOpportunity(FLAGGED)) expect(reason(e, 'basic'), e.type).toBe('full_consent_required');
  });

  test('every flagged fixture opportunity is held back at basic, including the document route', () => {
    for (const letter of 'hijkl') {
      expect(reason(result(`opp_fixture_${letter}`), 'basic'), letter).toBe('full_consent_required');
    }
  });

  test('full consent passes flagged opportunities', () => {
    for (const e of perOpportunity(FLAGGED)) expect(reason(e, 'full'), e.type).toBe('allowed');
  });

  test('a gap may name a step of its own opportunity only', () => {
    const own = event('opportunity_result', {
      opportunity_id: 'opp_fixture_b',
      status: 'near',
      gaps: [{ fix_type: 'document', step_key: 'cond.cond_b2.step' }],
    });
    const foreign = event('opportunity_result', {
      opportunity_id: PLAIN,
      status: 'near',
      gaps: [{ fix_type: 'action', step_key: 'cond.cond_h2.step' }],
    });
    expect(reason(own, 'basic')).toBe('allowed');
    expect(reason(foreign, 'full')).toBe('invalid_event');
  });

  test('an opportunity outside the pack is refused', () => {
    expect(reason(result('opp_fixture_missing'), 'full')).toBe('unknown_opportunity');
  });
});

describe('[row 15] anything off the permitted list is refused (§5.1, §5.4)', () => {
  const good = () => snapshot();
  test.each<[string, SyncEvent]>([
    ['not_eligible result', event('opportunity_result', { opportunity_id: PLAIN, status: 'not_eligible', gaps: [] })],
    ['granted_by on consent', event('consent_recorded', { level: 'full', notice_key: 'consent.full.notice', granted_by: 'self' })],
    ['a notice for another level', event('consent_recorded', { level: 'full', notice_key: 'consent.basic.notice' })],
    ['a bad consent level', event('consent_recorded', { level: 'all', notice_key: 'consent.all.notice' })],
    ['caste in a snapshot', event('progress_snapshot', { ...good(), f_caste: 'group_a' })],
    ['income in class_joined', event('class_joined', { class_code: '123456', first_name: 'Asha', income: 1 })],
    ['an ID in the first name', event('class_joined', { class_code: '123456', first_name: 'opp_fixture_a' })],
    ['an empty first name', event('class_joined', { class_code: '123456', first_name: '' })],
    ['a short class code', event('class_joined', { class_code: '123', first_name: 'Asha' })],
    ['an unknown type', event('answers_dump', { f_caste: 'group_a' })],
    ['a missing snapshot field', event('progress_snapshot', { journey_stage: 'discover' })],
    ['a bad stage', event('progress_snapshot', { ...good(), journey_stage: 'class_10' })],
    ['a count with an extra key', event('progress_snapshot', { ...good(), counts: { ...good().counts, opp_fixture_a: 1 } })],
    ['a fractional count', event('progress_snapshot', { ...good(), applied_total: 1.5 })],
    ['a non-boolean stuck flag', event('progress_snapshot', { ...good(), near_gap_stuck: 'no' })],
    ['a bad last-active time', event('progress_snapshot', { ...good(), last_active_at: 'today' })],
    ['an extra key on a result', event('opportunity_result', { opportunity_id: PLAIN, status: 'eligible', gaps: [], note: 'x' })],
    ['gaps that are not a list', event('opportunity_result', { opportunity_id: PLAIN, status: 'eligible', gaps: 'none' })],
    ['an extra key on a gap', event('opportunity_result', {
      opportunity_id: 'opp_fixture_b', status: 'near',
      gaps: [{ fix_type: 'document', step_key: 'cond.cond_b2.step', document_id: 'doc_fixture_plain' }],
    })],
    ['a cannot-change gap', event('opportunity_result', {
      opportunity_id: 'opp_fixture_b', status: 'near', gaps: [{ fix_type: 'cannot_change', step_key: 'cond.cond_b2.step' }],
    })],
    ['a non-boolean applied', event('opportunity_applied', { opportunity_id: PLAIN, applied: 'yes' })],
    ['an extra envelope field', event('class_joined', { class_code: '123456', first_name: 'Asha' }, { device_id: 'x' })],
    ['a bad event ID', event('class_joined', { class_code: '123456', first_name: 'Asha' }, { event_id: 'abc' })],
    ['a bad profile ID', event('class_joined', { class_code: '123456', first_name: 'Asha' }, { profile_id: 'asha' })],
    ['a bad sequence', event('class_joined', { class_code: '123456', first_name: 'Asha' }, { seq: -1 })],
    ['a bad timestamp', event('class_joined', { class_code: '123456', first_name: 'Asha' }, { occurred_at: 'now' })],
    ['a bad schema version', event('class_joined', { class_code: '123456', first_name: 'Asha' }, { schema_version: 2 })],
    ['a payload that is not an object', event('class_joined', null as unknown as Record<string, unknown>)],
  ])('%s', (_name, e) => {
    expect(reason(e, 'full')).toBe('invalid_event');
  });
});
