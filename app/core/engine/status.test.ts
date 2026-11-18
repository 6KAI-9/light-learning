import { describe, expect, test } from 'vitest';
import { assessOpportunity } from './status';
import { D, answered, ashaProfile, condition, fixturePack, opportunity, timing } from '../testing/fixture-pack';
import type { Answer, PackOpportunity } from '../types';

const NOW_DATE = D;
const pack = fixturePack();
const byLetter = (letter: string): PackOpportunity => {
  const found = pack.opportunities.find((o) => o.opportunity_id === `opp_fixture_${letter}`);
  if (!found) throw new Error(letter);
  return found;
};
const assess = (o: PackOpportunity, answers: Record<string, Answer | undefined> = ashaProfile().answers) =>
  assessOpportunity(o, answers, pack.questions, NOW_DATE);

describe('[row 4] status for the fixture persona, hand-worked from CONTRACTS §7.2 (ENG-1)', () => {
  test.each([
    ['a', 'eligible'],
    ['b', 'near'],
    ['c', 'near'],
    ['d', 'near'],
    ['e', 'not_eligible'],
    ['f', 'not_eligible'],
    ['g', 'need_info'],
    ['h', 'need_info'],
    ['i', 'eligible'],
    ['j', 'not_eligible'],
    ['k', 'need_info'],
    ['l', 'eligible'],
    ['m', 'eligible'],
    ['n', 'eligible'],
    ['o', 'near'],
  ])('opportunity %s is %s', (letter, expected) => {
    expect(assess(byLetter(letter)).status).toBe(expected);
  });

  test('exactly 2 fixable failures is near; a third makes it not eligible', () => {
    expect(assess(byLetter('c')).gaps).toHaveLength(2);
    expect(assess(byLetter('e')).status).toBe('not_eligible');
  });

  test('gaps are listed only for near: three fixable failures list none (ADR-0023)', () => {
    expect(assess(byLetter('e')).gaps).toEqual([]);
  });

  test('a fixable failure beside a cannot-change failure lists no gap (ADR-0023)', () => {
    const o = opportunity(
      'x',
      [
        condition('x1', 'f_gender', 'choice', 'eq', 'boy', 'cannot_change'),
        condition('x2', 'f_form', 'flag', 'is_true', null, 'action'),
      ],
      [timing('x', 'rolling')],
    );
    expect(assess(o).gaps).toEqual([]);
  });

  test('a cannot-change failure beats a fixable one', () => {
    const o = opportunity(
      'x',
      [
        condition('x1', 'f_gender', 'choice', 'eq', 'boy', 'cannot_change'),
        condition('x2', 'f_form', 'flag', 'is_true', null, 'action'),
      ],
      [timing('x', 'rolling')],
    );
    expect(assess(o).status).toBe('not_eligible');
  });

  test('a near result still lists its unknown question (§8.3 item 4)', () => {
    const o = opportunity(
      'x',
      [
        condition('x1', 'f_form', 'flag', 'is_true', null, 'action'),
        condition('x2', 'f_club', 'flag', 'is_true', null, 'action'),
      ],
      [timing('x', 'rolling')],
    );
    const result = assess(o);
    expect(result.status).toBe('near');
    expect(result.gaps.map((g) => g.condition_id)).toEqual(['cond_x1']);
    expect(result.unknown_question_ids).toEqual(['q_club']);
  });
});

describe('[row 6] unknown never leads to not eligible (ENG-2, INT-3)', () => {
  test('a profile with no answers is need_info for every opportunity', () => {
    for (const o of pack.opportunities) {
      expect(assess(o, {}).status, o.opportunity_id).toBe('need_info');
    }
  });

  test('all answers "I don\'t know" or "Prefer not to say" stays need_info', () => {
    const answers: Record<string, Answer> = {};
    for (const q of pack.questions) {
      answers[q.field_id] = q.sensitive_class === 'none' ? { state: 'unknown' } : { state: 'prefer_not_to_say' };
    }
    answers.f_birth_month = { state: 'unknown' };
    for (const o of pack.opportunities) {
      expect(assess(o, answers).status, o.opportunity_id).toBe('need_info');
    }
  });

  test('an OR group with one failed and one unknown alternative is unknown, not failed', () => {
    const answers = { ...ashaProfile().answers, f_hostel: undefined };
    const result = assess(byLetter('o'), answers);
    expect(result.status).toBe('need_info');
    expect(result.gaps).toEqual([]);
  });

  test('unknown_question_ids names what could settle it, and never an answered field', () => {
    expect(assess(byLetter('g')).unknown_question_ids).toEqual(['q_club']);
    expect(assess(byLetter('h')).unknown_question_ids).toEqual(['q_income']);
    expect(assess(byLetter('a')).unknown_question_ids).toEqual([]);
  });

  test('a birth month in the deciding month stays need_info and offers no question', () => {
    const o = opportunity('x', [condition('x1', 'f_birth_month', 'age', 'age_gte', 18, 'wait')], [timing('x', 'rolling')]);
    const result = assess(o, { f_birth_month: answered('2008-11') });
    expect(result.status).toBe('need_info');
    expect(result.unknown_question_ids).toEqual([]);
  });
});

describe('[row 4] gaps name their fix type, step key and parameters (ENG-3, §1.5)', () => {
  test('a document gap carries the document ID', () => {
    expect(assess(byLetter('b')).gaps).toEqual([
      {
        condition_id: 'cond_b2',
        group_id: 'grp_b2',
        fix_type: 'document',
        step_key: 'cond.cond_b2.step',
        params: [],
        document_id: 'doc_fixture_plain',
      },
    ]);
  });

  test('gaps keep action and exam fix types', () => {
    expect(assess(byLetter('c')).gaps.map((g) => [g.fix_type, g.step_key])).toEqual([
      ['action', 'cond.cond_c2.step'],
      ['exam', 'cond.cond_c3.step'],
    ]);
  });

  test('a wait gap on age says how many months: Jun 2009 turns 18 by Jun 2027, 7 months from Nov 2026', () => {
    expect(assess(byLetter('d')).gaps[0]).toMatchObject({
      fix_type: 'wait',
      params: [{ name: 'months', kind: 'months', value: 7 }],
    });
  });

  test('age_gt and the lower bound of age_between also supply months', () => {
    const answers = { f_birth_month: answered('2009-06') };
    const gt = opportunity('x', [condition('x1', 'f_birth_month', 'age', 'age_gt', 18, 'wait')], []);
    const between = opportunity('y', [condition('y1', 'f_birth_month', 'age', 'age_between', 18, 'wait', undefined, 25)], []);
    expect(assess(gt, answers).gaps[0]?.params[0]?.value).toBe(19);
    expect(assess(between, answers).gaps[0]?.params[0]?.value).toBe(7);
  });

  test('being too old on age_between has no months to wait for', () => {
    const o = opportunity('x', [condition('x1', 'f_birth_month', 'age', 'age_between', 14, 'wait', undefined, 16)], []);
    expect(assess(o, { f_birth_month: answered('2000-01') }).gaps[0]?.params).toEqual([]);
  });

  test('an age bound fixed to a past date gives no countdown', () => {
    const c = { ...condition('x1', 'f_birth_month', 'age', 'age_gte', 18, 'wait'), as_of_date: '2020-01-01' };
    const o = opportunity('x', [c], []);
    expect(assess(o, { f_birth_month: answered('2005-01') }).gaps[0]?.params).toEqual([]);
  });

  test('in a failed OR group the gap uses the lowest fixable condition ID', () => {
    const o = opportunity(
      'x',
      [
        condition('x3', 'f_exam', 'flag', 'is_true', null, 'exam', 'grp_x'),
        condition('x1', 'f_gender', 'choice', 'eq', 'boy', 'cannot_change', 'grp_x'),
        condition('x2', 'f_form', 'flag', 'is_true', null, 'action', 'grp_x'),
      ],
      [],
    );
    const result = assess(o);
    expect(result.status).toBe('near');
    expect(result.gaps.map((g) => g.condition_id)).toEqual(['cond_x2']);
  });

  test('a cannot-change failure produces no gap', () => {
    expect(assess(byLetter('j')).gaps).toEqual([]);
  });

  test('every condition is reported with its outcome', () => {
    expect(assess(byLetter('n')).conditions).toEqual([
      { condition_id: 'cond_n1', group_id: 'grp_n', outcome: 'fail' },
      { condition_id: 'cond_n2', group_id: 'grp_n', outcome: 'pass' },
    ]);
  });
});
