import { describe, expect, test } from 'vitest';
import type { DataPack } from '../../core';
import { createProfileState } from './profile-state';
import { isValidClassCode, joinClass, pendingClassCode } from './class-join';

const pack = { opportunities: [] } as unknown as DataPack;
const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
const who = { profile_id: '33333333-3333-4333-8333-333333333333', first_name: 'Lakshmi' };
const NOW = '2026-11-23T11:00:00+05:30';
let n = 0;
const newId = () => ids[n++ % ids.length] ?? ids[0]!;

describe('class code entry (TCH-0)', () => {
  test('[row 17] a class code is exactly 6 digits', () => {
    for (const ok of ['123456', '000000']) expect(isValidClassCode(ok)).toBe(true);
    for (const bad of ['12345', '1234567', 'abcdef', '12 456', '']) expect(isValidClassCode(bad)).toBe(false);
  });

  test('[row 17] joining stores the code and queues one class_joined event with only code and first name', () => {
    n = 0;
    const result = joinClass(createProfileState('guntur'), who, '123456', pack, NOW, newId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(pendingClassCode(result.state)).toBe('123456');
    expect(result.state.outbox).toHaveLength(1);
    const event = result.state.outbox![0]!;
    expect(event).toMatchObject({
      type: 'class_joined',
      profile_id: who.profile_id,
      seq: 1,
      occurred_at: NOW,
      schema_version: 1,
      payload: { class_code: '123456', first_name: 'Lakshmi' },
    });
    expect(Object.keys(event.payload).sort()).toEqual(['class_code', 'first_name']);
  });

  test('[row 17] entering the same code again queues nothing new', () => {
    n = 0;
    const first = joinClass(createProfileState('guntur'), who, '123456', pack, NOW, newId);
    if (!first.ok) throw new Error('expected ok');
    const again = joinClass(first.state, who, '123456', pack, NOW, newId);
    expect(again.ok && again.state.outbox).toHaveLength(1);
  });

  test('[row 17] a different code moves the student with a new event and the next seq', () => {
    n = 0;
    const first = joinClass(createProfileState('guntur'), who, '123456', pack, NOW, newId);
    if (!first.ok) throw new Error('expected ok');
    const moved = joinClass(first.state, who, '654321', pack, NOW, newId);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.state.outbox!.map((e) => e.seq)).toEqual([1, 2]);
    expect(pendingClassCode(moved.state)).toBe('654321');
  });

  test('[row 17] a bad code is refused and changes nothing', () => {
    const state = createProfileState('guntur');
    expect(joinClass(state, who, '12ab56', pack, NOW, newId)).toEqual({ ok: false, reason: 'invalid_code' });
  });

  test('[row 17] a first name the privacy rule refuses is not queued', () => {
    const refused = joinClass(createProfileState('guntur'), { ...who, first_name: 'opp_secret' }, '123456', pack, NOW, newId);
    expect(refused).toEqual({ ok: false, reason: 'not_allowed' });
  });
});
