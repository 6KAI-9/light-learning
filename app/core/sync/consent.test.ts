import { describe, expect, test } from 'vitest';
import { consentGrantor } from './consent';
import { DEMO_NOW } from '../clock';
import type { Answer, ProfileInput } from '../types';

const profile = (birth?: Answer): ProfileInput => ({
  answers: { f_birth_month: birth },
  interest_cards: [],
  interest_step_done: false,
});
const born = (value: string) => profile({ state: 'answered', value });

describe('[row 13] only a student certainly 18 or over grants their own consent (FAM-2, §5.5)', () => {
  // On 23 Nov 2026, someone born by 31 Oct 2008 is certainly 18.
  test('born before the deciding month: self', () => {
    expect(consentGrantor(born('2008-10'), DEMO_NOW)).toBe('self');
  });

  test('born in the deciding month: age is unknown, so a parent or guardian', () => {
    expect(consentGrantor(born('2008-11'), DEMO_NOW)).toBe('parent_guardian');
  });

  test('under 18: a parent or guardian', () => {
    expect(consentGrantor(born('2008-12'), DEMO_NOW)).toBe('parent_guardian');
  });

  test.each<[string, Answer | undefined]>([
    ['unanswered', undefined],
    ['"I don\'t know"', { state: 'unknown' }],
    ['"Prefer not to say"', { state: 'prefer_not_to_say' }],
    ['a malformed month', { state: 'answered', value: '2008-13' }],
    ['a value of the wrong type', { state: 'answered', value: true }],
  ])('age unknown through %s: a parent or guardian', (_name, answer) => {
    expect(consentGrantor(profile(answer), DEMO_NOW)).toBe('parent_guardian');
  });

  test('the change happens at IST midnight on the injected clock', () => {
    // Born Nov 2008 is certainly 18 only from 30 Nov 2026 IST, the month's last day.
    expect(consentGrantor(born('2008-11'), '2026-11-29T18:29:59Z')).toBe('parent_guardian');
    expect(consentGrantor(born('2008-11'), '2026-11-29T18:30:00Z')).toBe('self');
  });
});
