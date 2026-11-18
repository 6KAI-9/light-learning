// Who may grant consent (CONTRACTS §1.1, §5.5, FAM-2, FAM-3). The server never learns who granted
// it, so the phone enforces this. Only a student certainly 18 or over may grant their own.
import { istDate } from '../clock';
import { evaluateCondition } from '../engine/conditions';
import type { Instant, PackCondition, ProfileInput } from '../types';

export type ConsentGrantor = 'self' | 'parent_guardian';

const IS_ADULT: PackCondition = {
  condition_id: 'cond_consent_adult',
  group_id: 'grp_consent_adult',
  field_id: 'f_birth_month',
  condition_type: 'age',
  operator: 'age_gte',
  value: 18,
  fix_type: 'wait',
};

export function consentGrantor(profile: ProfileInput, now: Instant): ConsentGrantor {
  const outcome = evaluateCondition(IS_ADULT, profile.answers.f_birth_month, istDate(now));
  return outcome === 'pass' ? 'self' : 'parent_guardian';
}
