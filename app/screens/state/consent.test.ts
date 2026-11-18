import { describe, expect, test } from 'vitest';
import type { Answer, DataPack } from '../../core';
import { consentLevel, recordConsent, whoMayConsent } from './consent';
import { eventsToSend, queueEvent } from './outbox';
import { createProfileState, type ProfileState } from './profile-state';

const NOW = '2026-11-23T11:00:00+05:30';
const who = { profile_id: '33333333-3333-4333-8333-333333333333' };
let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const pack = {
  opportunities: [
    { opportunity_id: 'opp_plain', sensitive: false, conditions: [{ condition_id: 'c1' }] },
    { opportunity_id: 'opp_flagged', sensitive: true, conditions: [{ condition_id: 'c2' }] },
  ],
} as unknown as DataPack;

const withBirth = (answer: Answer | undefined): ProfileState => {
  const state = createProfileState('guntur');
  return { ...state, input: { ...state.input, answers: { ...state.input.answers, f_birth_month: answer } } };
};
const minor = withBirth({ state: 'answered', value: '2009-03' });
const adult = withBirth({ state: 'answered', value: '2000-01' });
const unknownAge = withBirth({ state: 'unknown' });

describe('consent (FAM-2, FAM-3)', () => {
  test('[row 13] a parent or guardian grants for an under-18 and for an unknown age; only an adult grants for self', () => {
    expect(whoMayConsent(minor, NOW)).toBe('parent_guardian');
    expect(whoMayConsent(unknownAge, NOW)).toBe('parent_guardian');
    expect(whoMayConsent(withBirth({ state: 'prefer_not_to_say' }), NOW)).toBe('parent_guardian');
    expect(whoMayConsent(adult, NOW)).toBe('self');
  });

  test('[row 13] an under-18 cannot record consent until a parent confirms, and nothing is queued', () => {
    const refused = recordConsent(minor, who, 'basic', false, pack, NOW, newId);
    expect(refused).toEqual({ ok: false, reason: 'parent_required' });
    expect(minor.outbox).toBeUndefined();
  });

  test('[row 13] a parent confirming records the grantor in the state and queues a consent_recorded event without it', () => {
    const result = recordConsent(minor, who, 'basic', true, pack, NOW, newId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.consent).toEqual({ level: 'basic', granted_by: 'parent_guardian', at: NOW, notice_key: 'consent.basic.notice' });
    expect(consentLevel(result.state)).toBe('basic');
    const event = result.state.outbox![0]!;
    expect(event.type).toBe('consent_recorded');
    expect(event.payload).toEqual({ level: 'basic', notice_key: 'consent.basic.notice' });
    expect(JSON.stringify(event)).not.toMatch(/granted_by|parent|guardian/);
  });

  test('[row 13] an adult needs no parent, and the record says self', () => {
    const result = recordConsent(adult, who, 'full', false, pack, NOW, newId);
    expect(result.ok && result.state.consent?.granted_by).toBe('self');
  });

  test('[row 13] with no consent recorded the level is none and a per-opportunity event is refused', () => {
    expect(consentLevel(minor)).toBe('none');
    const blocked = queueEvent(minor, who, 'opportunity_applied', { opportunity_id: 'opp_plain', applied: true }, consentLevel(minor), pack, NOW, newId);
    expect(blocked).toEqual({ ok: false, reason: 'consent_required' });
  });

  test('[row 13] basic consent allows an ordinary opportunity and still refuses a flagged one', () => {
    const basic = recordConsent(adult, who, 'basic', false, pack, NOW, newId);
    if (!basic.ok) throw new Error('expected ok');
    const level = consentLevel(basic.state);
    const plain = queueEvent(basic.state, who, 'opportunity_applied', { opportunity_id: 'opp_plain', applied: true }, level, pack, NOW, newId);
    const flagged = queueEvent(basic.state, who, 'opportunity_applied', { opportunity_id: 'opp_flagged', applied: true }, level, pack, NOW, newId);
    expect(plain.ok).toBe(true);
    expect(flagged).toEqual({ ok: false, reason: 'full_consent_required' });
  });

  test('[row 13] lowering consent removes unsent events above the new level and keeps the rest', () => {
    const full = recordConsent(adult, who, 'full', false, pack, NOW, newId);
    if (!full.ok) throw new Error('expected ok');
    let state = full.state;
    for (const id of ['opp_plain', 'opp_flagged']) {
      const queued = queueEvent(state, who, 'opportunity_applied', { opportunity_id: id, applied: true }, 'full', pack, NOW, newId);
      if (!queued.ok) throw new Error('expected ok');
      state = queued.state;
    }
    const lowered = recordConsent(state, who, 'basic', false, pack, NOW, newId);
    if (!lowered.ok) throw new Error('expected ok');
    const ids = lowered.state.outbox!.filter((e) => e.type === 'opportunity_applied').map((e) => e.payload.opportunity_id);
    expect(ids).toEqual(['opp_plain']);
    const none = recordConsent(lowered.state, who, 'none', false, pack, NOW, newId);
    expect(none.ok && none.state.outbox!.filter((e) => e.type === 'opportunity_applied')).toEqual([]);
  });

  test('[row 13] events are checked again when sent, so an event above the current level is held back', () => {
    const full = recordConsent(adult, who, 'full', false, pack, NOW, newId);
    if (!full.ok) throw new Error('expected ok');
    const queued = queueEvent(full.state, who, 'opportunity_applied', { opportunity_id: 'opp_flagged', applied: true }, 'full', pack, NOW, newId);
    if (!queued.ok) throw new Error('expected ok');
    expect(eventsToSend(queued.state, 'full', pack).map((e) => e.type)).toEqual(['consent_recorded', 'opportunity_applied']);
    expect(eventsToSend(queued.state, 'basic', pack).map((e) => e.type)).toEqual(['consent_recorded']);
  });
});
